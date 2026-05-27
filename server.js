const fs = require('fs');
const https = require('https')
const express = require('express');
const app = express();
const socketio = require('socket.io');
const cors = require("cors");
const key = fs.readFileSync('./data/cert.key');
const cert = fs.readFileSync('./data/cert.crt');
const expressServer = https.createServer({key, cert}, app);
const io = socketio(expressServer, {
    cors: {
        origin: ["https://127.0.0.1:5500", "https://localhost:5500", "https://frolic-malt-barge.ngrok-free.dev"],
        methods: ["GET", "POST"]
    },
    path: "/api/socket.io"  
});
expressServer.listen(8000, () => {
    console.log('WebRTC signaling server running on port 8000');
});
app.use(cors({
    origin: ["https://127.0.0.1:5500", "https://localhost:5500", "https://frolic-malt-barge.ngrok-free.dev"]
}));


const rooms = new Map();
const users = new Map();

io.on("connection", (socket) => {
    socket.on("createRoom", (username, callback) => {
        const roomId = String(Math.floor(Math.random() * 100000));    
        const room = {
            roomId: roomId,
            clients: new Map(),
            pendingRequests: new Map(),
            approvedUsernames: new Set()
        };
        rooms.set(roomId, room);
        callback({ success: true, roomId: roomId });
    });

    socket.on("requestJoin", (roomId, username, callback) => {
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: "Room does not exist" });
            return;
        }
        if (room.clients.size >= 2) {
            callback({ success: false, error: "Room is full" });
            return;
        }
        room.pendingRequests.set(socket.id, { username, timestamp: Date.now() });    

        io.to(room.creatorId).emit("joinRequest", {
            fromId: socket.id,
            fromName: username,
            roomId: roomId
        });
        callback({ success: true });
    });

    socket.on("acceptJoin", (requesterId, roomId) => {
        const room = rooms.get(roomId);
        if (!room) return;
        if (room.clients.size >= 2) {
            io.to(requesterId).emit("joinDeclined", { roomId: roomId, reason: "Room is full" });
        return;
        }
        const request = room.pendingRequests.get(requesterId);
        if (!request) return;

        room.pendingRequests.delete(requesterId);
        room.approvedUsernames.add(request.username);

        io.to(requesterId).emit("joinAccepted", {
            roomId: roomId,
            creatorName: room.creatorName
        });
    });

    socket.on("declineJoin", (requesterId, roomId) => {
        const room = rooms.get(roomId);
        if (!room) return;
        room.pendingRequests.delete(requesterId);
        io.to(requesterId).emit("joinDeclined", { roomId: roomId });
    });

    socket.on("joinRoom", (roomId, username) => {
        let room = rooms.get(roomId);
        if (!room) {
            socket.emit("roomNotFound");
            return;
        }
        const isCreator = (room.clients.size === 0);
        const isApproved = room.approvedUsernames?.has(username);
        if (!isCreator && !isApproved) {
            socket.emit("joinNotApproved");
            return;
        }
        if (room.clients.size >= 2) {
            socket.emit("roomFull");
            return;
        }
        if (isCreator) {
            room.creatorId = socket.id;
            room.creatorName = username;
        }

        room.clients.set(socket.id, { username, ready: false });
        socket.join(roomId);
        socket.roomId = roomId;
        users.set(socket.id, { username, roomId });
        // Assign roles
        if (room.clients.size === 1) {
            socket.emit("roleAssign", "first");
        } else if (room.clients.size === 2) {
            for (const [clientId, clientData] of room.clients) {
                if (clientId !== socket.id) {
                    io.to(clientId).emit("roleAssign", "first");
                    break;
                }
            }
            socket.emit("roleAssign", "second");

            io.to(roomId).emit("roomReady", {
                users: Array.from(room.clients.values()).map(c => c.username)
            });
        }
    });

    socket.on("offer", (offer) => {
        if (socket.roomId) {
            socket.to(socket.roomId).emit("offer", offer);
        }
    });

    socket.on("answer", (answer) => {
        if (socket.roomId) {
            socket.to(socket.roomId).emit("answer", answer);
        }
    });

    socket.on("ice-candidate", (candidate) => {
        if (socket.roomId) {
            socket.to(socket.roomId).emit("ice-candidate", candidate);
        }
    });
    
    socket.on("disconnect", () => {
        const user = users.get(socket.id);
        if (user && user.roomId) {
            const roomId = user.roomId;
            const room = rooms.get(roomId);
            if (room) {
                room.clients.delete(socket.id);
                room.pendingRequests.delete(socket.id);
                if (room.clients.size > 0) {
                    for (const [clientId] of room.clients) {
                        io.to(clientId).emit("peerDisconnected", user.username);
                    }
                }
                const isCreator = (socket.id === room.creatorId);
                if (isCreator && (room.clients.size > 0)) {
                    for (const [clientId] of room.clients) {
                        io.to(clientId).emit("roomClosed", { 
                            reason: "The room host has left. Room is closing." 
                        });
                    }
                    rooms.delete(roomId);
                }
                else if (room.clients.size === 0) {
                    rooms.delete(roomId);
                }
            }
        }
        users.delete(socket.id);
    });

    socket.on("initiateCall", (data) => {
        socket.to(socket.roomId).emit("incomingCall", {
            type: data.type,
            from: socket.id
        });
    });

    socket.on("acceptCall", () => {
        socket.emit("sendSystemMessage","Starting call");
        socket.to(socket.roomId).emit("callAccepted");
    });

    socket.on("declineCall", () => {
        socket.to(socket.roomId).emit("callDeclined");
    });

    socket.on("endCall", () => {
        socket.emit("sendSystemMessage", "Call has ended");
        socket.to(socket.roomId).emit("callEnded");
    });

    socket.on("setUsername", (username, callback) => {
        users.set(socket.id, { username, roomId: null });
        callback({ success: true });
    });

    socket.on("getRoomList", (callback) => {
        callback({ rooms: getRoomList() });
    });
});

function getRoomList() {
    const roomList = [];
    for (const [roomId, room] of rooms) {
        // Only show rooms that have a creator and aren't full (less than 2 members)
        if (room.creatorId && room.clients.size < 2) {
            roomList.push({
                roomId: roomId,
                creatorName: room.creatorName,
                memberCount: room.clients.size
            });
        }
    }
    return roomList;
}
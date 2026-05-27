import { 
    setMyRole,
    initializeWebRTC, 
    createAndSendOffer,
    getMyRole,
    getPeerConnection
} from './webRTCFunctions.js';

export function setupSocketListeners(socket) {

    socket.on("joinRequest", (data) => {
        // Create a message in the chat that serves as a request for joining with accept/decline buttons
        const messageBox = document.getElementById("msg-box");
        const messageContainer = document.createElement('div');
        messageContainer.className = 'join-request';
        messageContainer.innerHTML = `
            <span>${data.fromName} wants to join the room</span>
            <div class="join-request-buttons">
                <button id="acceptRequestButton" class="accept-button icon-btn">
                    <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><path d="M34.459 1.375a2.999 2.999 0 0 0-4.149.884L13.5 28.17l-8.198-7.58a2.999 2.999 0 1 0-4.073 4.405l10.764 9.952s.309.266.452.359a2.999 2.999 0 0 0 4.15-.884L35.343 5.524a2.999 2.999 0 0 0-.884-4.149z"></path>
                    </svg>
                </button>
                <button id="declineRequestButton" class="decline-button icon-btn">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.3 5.7a1 1 0 0 0-1.4 0L12 10.6 7.1 5.7a1 1 0 1 0-1.4 1.4L10.6 12l-4.9 4.9a1 1 0 1 0 1.4 1.4L12 13.4l4.9 4.9a1 1 0 0 0 1.4-1.4L13.4 12l4.9-4.9a1 1 0 0 0 0-1.4z"/>
                    </svg>
                </button>
            </div>
        `;
        messageBox.appendChild(messageContainer);
        messageBox.scrollTop = messageBox.scrollHeight;

        const acceptButton = messageContainer.querySelector('#acceptRequestButton');
        acceptButton.onclick = () => {
            socket.emit("acceptJoin", data.fromId, data.roomId);
            messageContainer.innerHTML = `<span>You accepted ${data.fromName}'s request to join</span>`;
            setTimeout(() => messageContainer.remove(), 3000);
        };

        const declineButton = messageContainer.querySelector('#declineRequestButton');
        declineButton.onclick = () => {
            socket.emit("declineJoin", data.fromId, data.roomId);
            messageContainer.innerHTML = `<span>You declined ${data.fromName}'s request to join</span>`;
            setTimeout(() => messageContainer.remove(), 3000);
        };
    });

    socket.on("joinNotApproved", () => {
        alert("You have not been approved to join this room yet.");
        window.leaveRoom();
    });

    socket.on("roomClosed", (data) => {
        alert(data.reason);
        window.updateChatTitle("");
        window.leaveRoom();
    });

    socket.on("roleAssign", (role) => {
        setMyRole(role);
        initializeWebRTC();
    });

    socket.on("roomReady", (data) => {
        window.isRoomReady = true;

        const otherUser = data.users.find(u => u !== window.username);
        if (otherUser) {
            window.updateChatTitle(otherUser);
        }
        window.showCallStarters();
        window.hideCallNotification();
        window.hideCallInterface();
        window.toggleMessageUI(true);
        if (getMyRole() === "first" && getPeerConnection() && 
            getPeerConnection().signalingState === "stable") {
            setTimeout(() => {
                createAndSendOffer();
            }, 500);
        }
    });

    socket.on("roomFull", () => {
        alert("Room is full. Redirecting to homepage...");
        window.leaveRoom();
    });

    socket.on("roomNotFound", () => {
        alert("Room not found. Redirecting to homepage...");
        window.leaveRoom();
    });

    socket.on("offer", async (offer) => {
        const pc = getPeerConnection();
        const myRole = getMyRole();
        if (myRole === "second" || (pc && pc.signalingState === "stable")) {
        try {
            await pc.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            socket.emit("answer", answer);
        } catch (err) {
            console.error("Error handling offer:", err);
        }
        }else {
        }
    });

    socket.on("answer", async (answer) => {
        const pc = getPeerConnection();
        const myRole = getMyRole();
        const signalingState = pc?.signalingState;
        if (myRole === "first" || signalingState === "have-local-offer") {
            try {
                await pc.setRemoteDescription(new RTCSessionDescription(answer));
            } catch (err) {
                console.error("Error handling answer:", err);
            }
        }
    });

    socket.on("ice-candidate", async (candidate) => {
        try {
            const pc = getPeerConnection();
            if (!pc) {
                // Queue ice candidate for later when connection is established
                setTimeout(() => {
                    const pc2 = getPeerConnection();
                    if (pc2 && pc2.remoteDescription) {
                        pc2.addIceCandidate(new RTCIceCandidate(candidate));
                    }
                }, 1000);
                return;
            }
        
            if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } else {
                setTimeout(async () => {
                    if (pc.remoteDescription) {
                        await pc.addIceCandidate(new RTCIceCandidate(candidate));
                    }
                }, 1000);
            }
        } catch (err) {
            console.error("Error adding ICE candidate:", err);
        }
    });

    socket.on("incomingCall", (data) => {
        sendSystemMessage("Incoming "+ data.type + "  call");
        window.showCallNotification(data.type);
        window.hideCallInterface();
        window.hideCallStarters();
        window.pendingCall = data;
    });

    socket.on("callAccepted", async () => {
        sendSystemMessage("Starting call");
        window.showCallInterface();
        window.hideCallStarters();
        window.hideCallNotification();
    
        const isVideoCall = window.pendingCallType === "video";
        if (window.startCall) {
            const stream = await window.startCall(isVideoCall);
            if (document.getElementById("local-video") && stream) {
                document.getElementById("local-video").srcObject = stream;
            }
        }
        if(isVideoCall){
            document.getElementById("local-video").style.display = 'block';
            document.getElementById("remote-video").style.display = 'block';
        }
        await new Promise(resolve => setTimeout(resolve, 100)); 
        const pc = getPeerConnection();
        if (!pc) {
            return;
        }
        // Renegotiate to send the new tracks to the other user
        if (pc.signalingState === "stable") {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit("offer", pc.localDescription);
        }
    });

    socket.on("callDeclined", () => {
        sendSystemMessage("Call was declined");
        window.showCallStarters();
        window.hideCallInterface();
        window.hideCallNotification();
        window.isCallActive = false;
        window.pendingCallType = null;
        window.pendingCall = null;
        window.cleanupMedia();
        const localVideo = document.getElementById("local-video");
        localVideo.srcObject = null;
    });

    socket.on("callEnded", () => {
        sendSystemMessage("Call has ended");
        window.hideCallInterface();
        window.hideCallNotification();
        window.showCallStarters();
        window.isCallActive = false;
        window.pendingCallType = null;
        window.pendingCall = null;
        window.cleanupMedia();
        const localVideo = document.getElementById("local-video");
        localVideo.srcObject = null;
    });

    socket.on("peerDisconnected", (username) => {
        sendSystemMessage(username + " has left the room");
        window.updateChatTitle("");
        window.hideCallStarters();
        window.hideCallNotification();
        window.hideCallInterface();
        window.toggleMessageUI(false);
        window.isCallActive = false;
        window.cleanupMedia();
        window.isRoomReady = false;
    });

    socket.on("sendSystemMessage", (text) => {
        sendSystemMessage(text);
    });


    function sendSystemMessage(text){
        const messageBox = document.getElementById("msg-box");
        const messageElement = document.createElement('div');
        messageElement.className = 'system-message';
        messageElement.textContent = (text);
        const now = new Date();
        const timeString = document.createElement('span');
        timeString.className = 'message-time';
        timeString.textContent = (now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        messageElement.appendChild(timeString);
        messageBox.appendChild(messageElement);
        messageBox.scrollTop = messageBox.scrollHeight;
    };
}

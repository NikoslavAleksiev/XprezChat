import { FileTransfer } from './fileTransfer.js';
import { setPeerConnection } from './mediaManager.js';
import { displayMessage, setDataChannelMI, displayedMessages, showTypingIndicator, hideTypingIndicator} from './messageInterface.js';

let peerConnection;
let dataChannel;
let myRole = null;
let isNegotiating = false;
let socketInstance = null;
let isRemoteScreenSharing = false;
const iceConfig = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" }
    ]
};

const messageInput = document.getElementById("msg-input");
const sendButton = document.getElementById("send-button");
const messageBox = document.getElementById("msg-box");
const remoteVideo = document.getElementById("remote-video");


export function setupWebRTC(socket) {
    socketInstance = socket;
}

export function setMyRole(role) {
    myRole = role;
}

export function getDataChannelWRTC() {
    return dataChannel;
}

export function getMyRole() {
    return myRole;
}

export function getPeerConnection() {
    return peerConnection;
}


export function setupDataChannelEvents(channel, role) {
    channel.onopen = () => {
        messageInput.disabled = false;
    };
    
    channel.onclose = () => {
        messageInput.disabled = true;
    };
    
    channel.onerror = (error) => {
        console.error(`Data channel error (${role}):`, error);
    };

    setDataChannelMI(channel);

    channel.onmessage = (event) => {
        const data = event.data;
        if (typeof data === 'string') {
            try {
                const parsed = JSON.parse(data);
                if (parsed.type === "file_metadata") {
                    FileTransfer.handleMetadata(data);
                    return;
                }
                else if (parsed.type === "chat") {
                    displayMessage({
                        text: parsed.text,
                        sender: parsed.sender,
                        isSent: false,
                        messageId: parsed.messageId
                    });
                    return;
                }

                else if (parsed.type === "delete_message"){
                    const messageElement = displayedMessages.get(parsed.messageId);
                    if (messageElement) {
                    messageElement.remove();
                        displayedMessages.delete(parsed.messageId);
                    }
                    return;
                }

                else if (parsed.type === "edit_message") {
                    const messageElement = displayedMessages.get(parsed.messageId);
                    if (messageElement) {
                        const contentDiv = messageElement.querySelector('.message-content');
                        const textNode = contentDiv.childNodes[0];
                        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
                            textNode.textContent = ` ${parsed.newText} `;
                        }
                    }
                    return;
                }
                
                else if (parsed.type === "typing_start") {
                showTypingIndicator(parsed.sender);
                return;
                }

                else if (parsed.type === "typing_stop") {
                hideTypingIndicator();
                return;
                }

                else if (parsed.type === "screen_share") {
                isRemoteScreenSharing = parsed.enabled;
                const screenShareVideo = document.getElementById("screen-share");
                if (screenShareVideo) {
                    if (parsed.enabled) {
                        screenShareVideo.style.display = 'block';
                    } else {
                        screenShareVideo.style.display = 'none';
                        screenShareVideo.srcObject = null;
                    }
                }
                return;
                }

                else if (parsed.type === "camera_toggle") {
                    const remoteVideo = document.getElementById("remote-video");
                    if (remoteVideo) {
                        if (parsed.enabled) {
                            remoteVideo.style.display = "block";
                        } else {
                            remoteVideo.style.display = "none";
                        }
                    }
                    return;
                }
            } catch(e){
                console.error("Failed to parse message:", data, e);
            }
        } else if (data instanceof ArrayBuffer) {
            FileTransfer.handleChunk(data);
        }
    };
}

export function initializeWebRTC() {
    peerConnection = new RTCPeerConnection(iceConfig);
    setPeerConnection(peerConnection);
    peerConnection.onicecandidate = handleIceCandidate;
    peerConnection.oniceconnectionstatechange = handleIceConnectionState;
    
    peerConnection.ontrack = (event) => {
    
    if (event.track.kind === 'audio') {
        const remoteVideo = document.getElementById("remote-video");
        if (remoteVideo && event.streams[0]) {
            remoteVideo.srcObject = event.streams[0];
        }
    } else if (event.track.kind === 'video') {
        if (isRemoteScreenSharing) {
            const screenShareVideo = document.getElementById("screen-share");
            if (screenShareVideo) {
                screenShareVideo.srcObject = event.streams[0];
                screenShareVideo.style.display = 'block';
            }
            isRemoteScreenSharing = false;
        } else {
            const remoteVideo = document.getElementById("remote-video");
            if (event.track.readyState === "live") {
                remoteVideo.srcObject = event.streams[0];
            }
        }
    };
}

    if (myRole === "first") {
        dataChannel = peerConnection.createDataChannel("chat");
        setupDataChannelEvents(dataChannel, "creator");
    } else {
        peerConnection.ondatachannel = (event) => {
            dataChannel = event.channel;
            setupDataChannelEvents(dataChannel, "receiver");
        };
    }
}

export async function createAndSendOffer() {
    if (isNegotiating) return;
    isNegotiating = true;
    
    try {
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        
        socketInstance.emit("offer", peerConnection.localDescription);
    } catch (err) {
        console.error("Error creating offer:", err);
    } finally {
        isNegotiating = false;
    }
}

function handleIceCandidate(event) {
    if (event.candidate) {
        socketInstance.emit("ice-candidate", event.candidate);
    }
}

function handleIceConnectionState() {
    const state = peerConnection.iceConnectionState;
    if (state === "failed") {
        if (myRole === "first") {
            createAndSendOffer();
        }
    }
}

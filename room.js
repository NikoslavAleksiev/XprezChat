import { setupWebRTC, getDataChannelWRTC, getPeerConnection } from './webRTCFunctions.js';
import { setupSocketListeners } from '../socketListeners.js';
import { FileTransfer } from './fileTransfer.js';
import { 
    setPeerConnection, 
    startCall, 
    setMicrophoneEnabled, 
    setCameraEnabled, 
    setScreenSharingEnabled,
    getMicrophoneEnabled,
    getCameraEnabled,
    getScreenSharingEnabled,
    getLocalStream,
    cleanupMedia,
    setupMediaManager,
    getScreenShareStream 
} from './mediaManager.js';
import { setupMessageInterface, displayMessage,currentlyEditingMessageId} from './messageInterface.js';

const urlParams = new URLSearchParams(window.location.search);
const roomId = urlParams.get('roomId');
const username = urlParams.get('username');

if (!roomId || !username) {
    alert("Invalid room access. Redirecting to homepage...");
    window.leaveRoom();
}

const socket = io({
    path: "/api/socket.io", 
    transports: ["websocket"]
});
socket.on("connect", () => {
    socket.emit("joinRoom", roomId, username);
});


window.isCallActive = false;
window.pendingCallType = null;
let isRoomReady = false;
let isMessageUIDisabled = true;
let isTyping = false;
let typingTimeout = null;


const body = document.body;
const localVideo = document.getElementById("local-video");
const remoteVideo = document.getElementById("remote-video");
const screenShareVideo = document.getElementById("screen-share");
const darkModeToggle = document.getElementById("darkModeToggle");
const chatInterface = document.getElementById("chatInterface");
const callInterface = document.getElementById("videos");
const messageInput = document.getElementById("msg-input");
const emojiPanel = document.getElementById("emojiPanel");
const emojiButton = document.getElementById("emoji-button");
const emojis = document.querySelectorAll('.emoji');
const fileButton = document.getElementById("file-button");
const messageBox = document.getElementById("msg-box");
const startVoiceCallButton = document.getElementById("startVoiceCall");
const startVideoCallButton = document.getElementById("startVideoCall");
const leaveRoomButton = document.getElementById("leaveRoomButton");
const acceptCallButton = document.getElementById("acceptCall");
const declineCallButton = document.getElementById("declineCall");
const muteButton = document.getElementById("muteButton");
const cameraButton = document.getElementById("cameraButton");
const screenShareButton = document.getElementById("screenShareButton");
const hangUpButton = document.getElementById("hangUpButton");
const callNotification = document.getElementById("callNotification");
const chatTitle = document.getElementById("chatTitle");
const callText = document.getElementById("callText");
checkStoredTheme();
hideCallNotification();
hideCallInterface();
hideCallStarters();
toggleMessageUI(false);
updateChatTitle("");


setupWebRTC(socket);
setupMediaManager(socket);
setupSocketListeners(socket);
setupMessageInterface(messageBox, username);


darkModeToggle.addEventListener('click', () => {
    body.classList.toggle('light');
    const isLight = body.classList.contains('light');
    sessionStorage.setItem('theme', isLight ? 'light' : 'dark');
    darkModeToggle.innerHTML = isLight ? 
    `<svg width="20" height="20" fill="currentColor" viewBox="0 0 292.299 292.299">
    <g>
	    <g>
		    <path d="M153.699,292.138C68.95,292.138,0,223.185,0,138.439C0,79.742,32.675,27.002,85.28,0.807
			c2.369-1.174,5.215-0.718,7.077,1.144c1.864,1.864,2.345,4.711,1.183,7.074C83.941,28.527,79.077,49.496,79.077,71.33
			c0,77.972,63.432,141.407,141.395,141.407c22.08,0,43.247-4.978,62.942-14.777c2.366-1.177,5.213-0.721,7.074,1.141
			c1.873,1.867,2.342,4.714,1.177,7.073C265.61,259.195,212.738,292.138,153.699,292.138z"/>
	    </g>
    </g>
    </svg>` :
    `<svg viewBox="0 0 64 64">
                    <circle cx="32.003" cy="32.005" r="16.001"/>
                    <path d="M12.001,31.997c0-2.211-1.789-4-4-4H4c-2.211,0-4,1.789-4,4s1.789,4,4,4h4C10.212,35.997,12.001,34.208,12.001,31.997z"/>
                    <path d="M12.204,46.139l-2.832,2.833c-1.563,1.562-1.563,4.094,0,5.656c1.562,1.562,4.094,1.562,5.657,0l2.833-2.832c1.562-1.562,1.562-4.095,0-5.657C16.298,44.576,13.767,44.576,12.204,46.139z"/>
                    <path d="M32.003,51.999c-2.211,0-4,1.789-4,4V60c0,2.211,1.789,4,4,4s4-1.789,4-4v-4.001C36.003,53.788,34.21,51.999,32.003,51.999z"/>
                    <path d="M51.798,46.143c-1.559-1.566-4.091-1.566-5.653-0.004s-1.562,4.095,0,5.657l2.829,2.828c1.562,1.57,4.094,1.562,5.656,0s1.566-4.09,0-5.656L51.798,46.143z"/>
                    <path d="M60.006,27.997l-4.009,0.008c-2.203-0.008-3.992,1.781-3.992,3.992c-0.008,2.211,1.789,4,3.992,4h4.001c2.219,0.008,4-1.789,4-4C64.002,29.79,62.217,27.997,60.006,27.997z"/>
                    <path d="M51.798,17.859l2.828-2.829c1.574-1.566,1.562-4.094,0-5.657c-1.559-1.567-4.09-1.567-5.652-0.004l-2.829,2.836c-1.562,1.555-1.562,4.086,0,5.649C47.699,19.426,50.239,19.418,51.798,17.859z"/>
                    <path d="M32.003,11.995c2.207,0.016,4-1.789,4-3.992v-4c0-2.219-1.789-4-4-4c-2.211-0.008-4,1.781-4,3.993l0.008,4.008C28.003,10.206,29.792,11.995,32.003,11.995z"/>
                    <path d="M12.212,17.855c1.555,1.562,4.079,1.562,5.646-0.004c1.574-1.551,1.566-4.09,0.008-5.649l-2.829-2.828c-1.57-1.571-4.094-1.559-5.657,0c-1.575,1.559-1.575,4.09-0.012,5.653L12.212,17.855z"/>
    </svg>`;
});

messageInput.addEventListener('input', function() {
    if (isMessageUIDisabled) return;
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 100) + 'px';
    
    // Typing indicator logic
    const dataChannel = getDataChannelWRTC();
    if (!dataChannel || dataChannel.readyState !== "open") return;
    
    if (typingTimeout) clearTimeout(typingTimeout);
    
    if (!isTyping) {
        isTyping = true;
        dataChannel.send(JSON.stringify({type: "typing_start", sender: username}));
    }

    typingTimeout = setTimeout(() => {
        if (isTyping) {
            isTyping = false;
            dataChannel.send(JSON.stringify({type: "typing_stop"}));
        }
    }, 1500);
});

messageInput.addEventListener('keydown', (e) => {
    if (isMessageUIDisabled) return;
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault(); 
        sendMessage();
    }
})

emojiButton.addEventListener('click', (e) => {
    if (isMessageUIDisabled) return;
    e.stopPropagation();
    const isVisible = emojiPanel.style.display === 'flex';
    emojiPanel.style.display = isVisible ? 'none' : 'flex';
});

emojis.forEach(emoji => {
    emoji.addEventListener('click', () => {
        if (isMessageUIDisabled) return;
        const emojiChar = emoji.textContent;
        const editTextarea = document.querySelector('.edit-textarea');
        if (editTextarea) {
            const cursorPos = editTextarea.selectionStart;
            const textBefore = editTextarea.value.substring(0, cursorPos);
            const textAfter = editTextarea.value.substring(cursorPos);
            editTextarea.value = textBefore + emojiChar + textAfter;
            editTextarea.focus();
            const newCursorPos = cursorPos + emojiChar.length;
            editTextarea.setSelectionRange(newCursorPos, newCursorPos);
            editTextarea.dispatchEvent(new Event('input'));
            
        } 
        else {
            const cursorPos = messageInput.selectionStart;
            const textBefore = messageInput.value.substring(0, cursorPos);
            const textAfter = messageInput.value.substring(cursorPos);   
            messageInput.value = textBefore + emojiChar + textAfter;
            messageInput.focus();     
            const newCursorPos = cursorPos + emojiChar.length;
            messageInput.setSelectionRange(newCursorPos, newCursorPos); 
            messageInput.dispatchEvent(new Event('input')); }    
    });
});

document.addEventListener('click', (e) => {
    //close emojis when clicking elsewhere
    if (emojiPanel && emojiButton) {
        if (!emojiPanel.contains(e.target) && !emojiButton.contains(e.target)) {
            emojiPanel.style.display = 'none';
        }
    }
});

fileButton.addEventListener('click', () => {
    if (isMessageUIDisabled) return;
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.onchange = (event) => {
        const file = event.target.files[0];
        if (file) sendFile(file);
    };
    fileInput.click();
});

startVoiceCallButton.addEventListener('click', () => {
    if (!isCallActive && window.isRoomReady) {
        window.pendingCallType = "voice";
        socket.emit("initiateCall", { type: "voice" });
        hideCallStarters();
        hideCallInterface();
        hideCallNotification();
    }
});

startVideoCallButton.addEventListener('click', () => {
    if (!isCallActive && window.isRoomReady) {
        window.pendingCallType = "video";
        socket.emit("initiateCall", { type: "video" });
        hideCallStarters();
        hideCallInterface();
        hideCallNotification();
    }
});

acceptCallButton.addEventListener('click', async () => {
    hideCallNotification();
    isCallActive = true;
    showCallInterface();
    hideCallStarters();
    const isVideoCall = window.pendingCall?.type === "video";
    if(isVideoCall){
        localVideo.style.display = 'block';
        remoteVideo.style.display = 'block';
    }

    const stream = await startCall(isVideoCall);
    if (localVideo && stream) {
        localVideo.srcObject = stream;
    }
    
    socket.emit("acceptCall");
});

declineCallButton.addEventListener('click', () => {
    hideCallNotification();
    showCallStarters();
    socket.emit("declineCall");
});

muteButton.addEventListener('click', () => {
    const isEnabled = getMicrophoneEnabled();
    setMicrophoneEnabled(!isEnabled);
    muteButton.innerHTML = isEnabled ? 
    `<svg width="20" height="20" viewBox="-5 0 32 32">
        <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
            <g transform="translate(-107.000000, -309.000000)" fill="currentColor">
                <path d="M118,333 C121.866,333 125,329.866 125,326 L125,316 C125,312.134 121.866,309 118,309 C114.134,309 111,312.134 111,316 L111,326 C111,329.866 114.134,333 118,333 L118,333 Z M129,328 L127,328 C126.089,332.007 122.282,335 118,335 C113.718,335 109.911,332.007 109,328 L107,328 C107.883,332.799 112.063,336.51 117,336.955 L117,339 L116,339 C115.448,339 115,339.448 115,340 C115,340.553 115.448,341 116,341 L120,341 C120.552,341 121,340.553 121,340 C121,339.448 120.552,339 120,339 L119,339 L119,336.955 C123.937,336.51 128.117,332.799 129,328 L129,328 Z">s</path>
            </g>
        </g>
    </svg>`      : 
    `<svg width="20" height="20" viewBox="-3.5 0 32 32">
        <g fill="currentColor" fill-rule="evenodd">
            <g transform="translate(-156, -309)">
                <path d="M169,335 C167.061,335 165.236,334.362 163.716,333.318 L162.31,334.742 C163.944,335.953 165.892,336.765 168,336.955 L168,339 L167,339 C166.448,339 166,339.448 166,340 C166,340.553 166.448,341 167,341 L171,341 C171.552,341 172,340.553 172,340 C172,339.448 171.552,339 171,339 L170,339 L170,336.955 C174.938,336.51 179.117,332.799 180,328 L178,328 C177.089,332.007 173.282,335 169,335 Z M176,326 L176,320.739 L164.735,331.515 C165.918,332.432 167.386,333 169,333 C172.866,333 176,329.866 176,326 Z M160.047,328.145 L160,328 L158,328 C158.109,328.596 158.271,329.175 158.478,329.733 L160.047,328.145 Z M179.577,312.013 L155.99,334.597 L157.418,336.005 L181.014,313.433 L179.577,312.013 Z M169,309 C165.134,309 162,312.134 162,316 L161.997,326.309 L175.489,313.401 C174.456,310.825 171.946,309 169,309 Z"/>
            </g>
        </g>
    </svg>`;
});

cameraButton.addEventListener('click', async () => {
    const isEnabled = getCameraEnabled();
    await setCameraEnabled(!isEnabled);
    cameraButton.innerHTML = !isEnabled ? 
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor">
        <g>
            <path d="M18 9.5V7C18 5.9 17.1 5 16 5H4C2.9 5 2 5.9 2 7V17C2 18.1 2.9 19 4 19H16C17.1 19 18 18.1 18 17V14.5L22 18.5V5.5L18 9.5Z" fill="currentColor"/>
            <line x1="2" y1="2" x2="22" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </g>
    </svg>` :
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
        <path d="M18 9.5V7C18 5.9 17.1 5 16 5H4C2.9 5 2 5.9 2 7V17C2 18.1 2.9 19 4 19H16C17.1 19 18 18.1 18 17V14.5L22 18.5V5.5L18 9.5Z"/>
    </svg>`;
    localVideo.style.display = !isEnabled ? "block" : "none";
    if (localVideo && getLocalStream()) {
        localVideo.srcObject = getLocalStream();
    }
});

screenShareButton.addEventListener('click', async () => {
    const isEnabled = getScreenSharingEnabled();
    if (isEnabled) {
        const stream = getScreenShareStream?.();
        const track = stream?.getVideoTracks()[0];
        if (track && track.readyState === "ended") {
            await setScreenSharingEnabled(false);
            screenShareButton.innerHTML = 
            `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <<path d="M13 3H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2v-3" />
                <<path d="M8 21h8" />
                <<path d="M12 17v4" />
                <<path d="M17 8l5-5" />
                <<path d="M17 3h5v5" />
            </svg>`;
            return;
        }
    }
    
    await setScreenSharingEnabled(!isEnabled);
    screenShareButton.innerHTML = !isEnabled ? 
    `<svg width="20"height="20"viewBox="0 0 24 24"fill="none"stroke="currentColor"stroke-width="2"stroke-linecap="round"stroke-linejoin="round">
        <path d="M13 3H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2v-3" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M22 3l-5 5" />
        <path d="M17 3l5 5" />
    </svg>` : 
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 3H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2v-3" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M17 8l5-5" />
        <path d="M17 3h5v5" />
    </svg>`;
});

hangUpButton.addEventListener('click', async () => {
    cleanupMedia();
    
    isCallActive = false;
    window.pendingCallType = null;
    window.pendingCall = null;
    
    hideCallInterface();
    showCallStarters();  
    hideCallNotification();   

    localVideo.srcObject = null;
    remoteVideo.srcObject = null;
    screenShareVideo.srcObject = null;
    localVideo.style.display = "none";
    remoteVideo.style.display = "none";
    screenShareVideo.style.display = "none";
    
    socket.emit("endCall");
});

leaveRoomButton.addEventListener("click", () => {
    const confirmLeave = confirm("Are you sure you want to leave the room?");
    if (confirmLeave) {
        window.leaveRoom();
    }
});


function sendMessage() {
    const messageText = messageInput.value.trim();
    const dataChannel = getDataChannelWRTC();
    if (messageText && dataChannel && dataChannel.readyState === "open") {
        const messageId = Date.now();
        const messageData = JSON.stringify({
            type: "chat",
            sender: username,
            text: messageText,
            messageId: messageId
        });
        dataChannel.send(messageData);

        if (isTyping) {
            isTyping = false;
            if (typingTimeout) clearTimeout(typingTimeout);
            dataChannel.send(JSON.stringify({ type: "typing_stop" }));
        }

        displayMessage({
            text: messageText,
            isSent: true,
            messageId: messageId
        });
        messageInput.value = '';
        messageInput.style.height = 'auto';
    }
}

async function sendFile(file) {
    const dataChannel = getDataChannelWRTC();
    if (!dataChannel || dataChannel.readyState !== "open") {
        return;
    }

    const CHUNK_SIZE = 16384; 
    const BATCH_SIZE = 50; 
    const messageId  = Date.now();
    let offset = 0;
    
    const metadata = {
        type: "file_metadata",
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        totalChunks: Math.ceil(file.size / CHUNK_SIZE),
        messageId : messageId 
    };
    dataChannel.send(JSON.stringify(metadata));
    
    displayMessage({
        isSent: true,
        messageId:messageId,
        fileData: {
            name: file.name,
            size: file.size,
            blob: file,
            type: file.type
        }
    });
    
    async function sendNextBatch() {
        for (let i = 0; i < BATCH_SIZE && offset < file.size; i++) {
            const end = Math.min(offset + CHUNK_SIZE, file.size);
            const chunk = file.slice(offset, end);
            
            const arrayBuffer = await chunk.arrayBuffer();
            dataChannel.send(arrayBuffer);
            offset += arrayBuffer.byteLength;
        }
        
        if (offset < file.size) {
            setTimeout(sendNextBatch, 50);
        }
    }
    sendNextBatch();
}


function checkStoredTheme() {
    const storedTheme = sessionStorage.getItem("theme");
    if (storedTheme === 'light') {
    body.classList.add('light');
    darkModeToggle.innerHTML = `<svg width="20" height="20" fill="currentColor" viewBox="0 0 292.299 292.299">
    <g>
	    <g>
		    <path d="M153.699,292.138C68.95,292.138,0,223.185,0,138.439C0,79.742,32.675,27.002,85.28,0.807
			c2.369-1.174,5.215-0.718,7.077,1.144c1.864,1.864,2.345,4.711,1.183,7.074C83.941,28.527,79.077,49.496,79.077,71.33
			c0,77.972,63.432,141.407,141.395,141.407c22.08,0,43.247-4.978,62.942-14.777c2.366-1.177,5.213-0.721,7.074,1.141
			c1.873,1.867,2.342,4.714,1.177,7.073C265.61,259.195,212.738,292.138,153.699,292.138z"/>
	    </g>
    </g>
    </svg>`;
    }
    else{
        darkModeToggle.innerHTML =`<svg viewBox="0 0 64 64">
                    <circle cx="32.003" cy="32.005" r="16.001"/>
                    <path d="M12.001,31.997c0-2.211-1.789-4-4-4H4c-2.211,0-4,1.789-4,4s1.789,4,4,4h4C10.212,35.997,12.001,34.208,12.001,31.997z"/>
                    <path d="M12.204,46.139l-2.832,2.833c-1.563,1.562-1.563,4.094,0,5.656c1.562,1.562,4.094,1.562,5.657,0l2.833-2.832c1.562-1.562,1.562-4.095,0-5.657C16.298,44.576,13.767,44.576,12.204,46.139z"/>
                    <path d="M32.003,51.999c-2.211,0-4,1.789-4,4V60c0,2.211,1.789,4,4,4s4-1.789,4-4v-4.001C36.003,53.788,34.21,51.999,32.003,51.999z"/>
                    <path d="M51.798,46.143c-1.559-1.566-4.091-1.566-5.653-0.004s-1.562,4.095,0,5.657l2.829,2.828c1.562,1.57,4.094,1.562,5.656,0s1.566-4.09,0-5.656L51.798,46.143z"/>
                    <path d="M60.006,27.997l-4.009,0.008c-2.203-0.008-3.992,1.781-3.992,3.992c-0.008,2.211,1.789,4,3.992,4h4.001c2.219,0.008,4-1.789,4-4C64.002,29.79,62.217,27.997,60.006,27.997z"/>
                    <path d="M51.798,17.859l2.828-2.829c1.574-1.566,1.562-4.094,0-5.657c-1.559-1.567-4.09-1.567-5.652-0.004l-2.829,2.836c-1.562,1.555-1.562,4.086,0,5.649C47.699,19.426,50.239,19.418,51.798,17.859z"/>
                    <path d="M32.003,11.995c2.207,0.016,4-1.789,4-3.992v-4c0-2.219-1.789-4-4-4c-2.211-0.008-4,1.781-4,3.993l0.008,4.008C28.003,10.206,29.792,11.995,32.003,11.995z"/>
                    <path d="M12.212,17.855c1.555,1.562,4.079,1.562,5.646-0.004c1.574-1.551,1.566-4.09,0.008-5.649l-2.829-2.828c-1.57-1.571-4.094-1.559-5.657,0c-1.575,1.559-1.575,4.09-0.012,5.653L12.212,17.855z"/>
    </svg>`;
    }
    
    
}

function hideCallNotification() {
    callNotification.style.display = "none";
}

function showCallNotification(type) {
    callText.textContent = "Incoming "+ type + " call";
    callNotification.style.display = "inline-block";
}

function hideCallStarters(){
    startVoiceCallButton.style.display = "none";
    startVideoCallButton.style.display = "none";
}

function showCallStarters(){
    startVoiceCallButton.style.display = "inline-block";
    startVideoCallButton.style.display = "inline-block";
}

function hideCallInterface() {
    callInterface.style.display = "none";
}

function showCallInterface() {
    screenShareButton.innerHTML =  
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 3H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2v-3" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M17 8l5-5" />
        <path d="M17 3h5v5" />
    </svg>`;
    const isVideoCall = window.pendingCall?.type === "video" || window.pendingCallType === "video";
    cameraButton.innerHTML = !isVideoCall ?
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
        <path d="M18 9.5V7C18 5.9 17.1 5 16 5H4C2.9 5 2 5.9 2 7V17C2 18.1 2.9 19 4 19H16C17.1 19 18 18.1 18 17V14.5L22 18.5V5.5L18 9.5Z"/>
    </svg>` :
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor">
        <g>
            <path d="M18 9.5V7C18 5.9 17.1 5 16 5H4C2.9 5 2 5.9 2 7V17C2 18.1 2.9 19 4 19H16C17.1 19 18 18.1 18 17V14.5L22 18.5V5.5L18 9.5Z" fill="currentColor"/>
            <line x1="2" y1="2" x2="22" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </g>
    </svg>`;
    muteButton.innerHTML =  
    `<svg width="20" height="20" viewBox="-3.5 0 32 32">
        <g fill="currentColor" fill-rule="evenodd">
            <g transform="translate(-156, -309)">
                <path d="M169,335 C167.061,335 165.236,334.362 163.716,333.318 L162.31,334.742 C163.944,335.953 165.892,336.765 168,336.955 L168,339 L167,339 C166.448,339 166,339.448 166,340 C166,340.553 166.448,341 167,341 L171,341 C171.552,341 172,340.553 172,340 C172,339.448 171.552,339 171,339 L170,339 L170,336.955 C174.938,336.51 179.117,332.799 180,328 L178,328 C177.089,332.007 173.282,335 169,335 Z M176,326 L176,320.739 L164.735,331.515 C165.918,332.432 167.386,333 169,333 C172.866,333 176,329.866 176,326 Z M160.047,328.145 L160,328 L158,328 C158.109,328.596 158.271,329.175 158.478,329.733 L160.047,328.145 Z M179.577,312.013 L155.99,334.597 L157.418,336.005 L181.014,313.433 L179.577,312.013 Z M169,309 C165.134,309 162,312.134 162,316 L161.997,326.309 L175.489,313.401 C174.456,310.825 171.946,309 169,309 Z"/>
            </g>
        </g>
    </svg>`
    callInterface.style.display = "block";
}

function toggleMessageUI(enabled) {
    isMessageUIDisabled = !enabled;
    messageInput.placeholder = enabled ? "Type a message..." : "Waiting for other user to join...";
    chatInterface.style.opacity = enabled ? "1" : "0.6";
}

function updateChatTitle(text){
    chatTitle.textContent = text;
}


function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

function leaveRoom() {
    cleanupMedia();
    
    const pc = getPeerConnection();
    if (pc) {
        pc.close();
    }
    
    isRoomReady = false;
    isCallActive = false;
    window.pendingCallType = null;
    window.pendingCall = null;

    hideCallStarters();
    hideCallInterface();
    hideCallNotification();
    toggleMessageUI(false);
    
    if (localVideo) {
        localVideo.srcObject = null;
    }
    
    window.location.href = "/";
}


window.addEventListener('beforeunload', () => {
    cleanupMedia();
});

window.username = username;
window.updateChatTitle = updateChatTitle;
window.leaveRoom = leaveRoom;
window.startCall = startCall;
window.showCallNotification = showCallNotification;
window.hideCallNotification = hideCallNotification;
window.showCallInterface = showCallInterface;
window.hideCallInterface = hideCallInterface;
window.showCallStarters = showCallStarters;
window.hideCallStarters = hideCallStarters;
window.toggleMessageUI = toggleMessageUI;
window.cleanupMedia = cleanupMedia;
window.isRoomReady = isRoomReady;
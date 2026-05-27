import { getDataChannelWRTC } from './webRTCFunctions.js';

let peerConnection = null;
let localStream = null;           
let screenShareStream = null;
let socketInstance = null;     

let isMicrophoneEnabled = true;
let isCameraEnabled = false;
let isScreenSharingEnabled = false;

export function getMicrophoneEnabled() { return isMicrophoneEnabled; }
export function getCameraEnabled() { return isCameraEnabled; }
export function getScreenSharingEnabled() { return isScreenSharingEnabled; }
export function getLocalStream() { return localStream; }
export function getScreenShareStream() {return screenShareStream;}
export function setPeerConnection(pc) {peerConnection = pc;}
export function setupMediaManager(socket) {socketInstance = socket;}


export async function startCall(isVideoCall) {
    if (!peerConnection) {
        console.error("No peer connection available");
        return null;
    }

    try {
        const constraints = {
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            },
            video: isVideoCall ? { 
                width: { ideal: 1280, max: 1920 },
                height: { ideal: 720, max: 1080 },
                aspectRatio: 16/9
            } : false
        };
        
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
        }
        
        localStream = stream;
        isCameraEnabled = isVideoCall;
        isMicrophoneEnabled = true;
        
        stream.getTracks().forEach(track => {
            peerConnection.addTrack(track, stream);
        });

        if (peerConnection.signalingState === "stable") {
            await renegotiate();
        }
        
        return stream;
    } catch (err) {
        console.error("Failed to start call:", err);
        throw err;
    }
}

export function setMicrophoneEnabled(enabled) {
    if (!localStream) return;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
        audioTrack.enabled = enabled;
        isMicrophoneEnabled = enabled;
    }
}

export async function setCameraEnabled(enabled) {
    if (!peerConnection) return;
    const dataChannel = getDataChannelWRTC();
    const existingVideoTrack = localStream?.getVideoTracks()[0];
    
    if (enabled && !isCameraEnabled) {
        if (existingVideoTrack) {
            // If track exists but was disabled - re-enable it
            existingVideoTrack.enabled = true;
            isCameraEnabled = true;
        } else {
            // If no video track exists - add one (requires renegotiation)
            const videoStream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    width: { ideal: 1280, max: 1920 },
                    height: { ideal: 720, max: 1080 },
                    aspectRatio: 16/9
                }, 
                audio: false 
            });
            const videoTrack = videoStream.getVideoTracks()[0];
            
            if (videoTrack) {
                peerConnection.addTrack(videoTrack, videoStream);
                localStream.addTrack(videoTrack);
                isCameraEnabled = true;
                await renegotiate();
            }
        }
    } else if (!enabled && isCameraEnabled) {
        if (existingVideoTrack) {
            existingVideoTrack.enabled = false;
            isCameraEnabled = false;
        }
    }
    if (dataChannel && dataChannel.readyState === "open") {
        dataChannel.send(JSON.stringify({
            type: "camera_toggle",
            enabled: isCameraEnabled
        }));
    }
}

export async function setScreenSharingEnabled(enabled) {
    if (!peerConnection) return;
    
    const dataChannel = getDataChannelWRTC();
    const existingScreenTrack = screenShareStream?.getVideoTracks()[0];
    
    if (enabled && !isScreenSharingEnabled) {
        if (existingScreenTrack && existingScreenTrack.readyState === "live") {
            existingScreenTrack.enabled = true;
            isScreenSharingEnabled = true;
            
            if (dataChannel && dataChannel.readyState === "open") {
                dataChannel.send(JSON.stringify({
                    type: "screen_share",
                    enabled: true
                }));
            }
        } else {
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                const newVideoTrack = stream.getVideoTracks()[0];
                
                if (newVideoTrack) {
                    // Remove old dead track if exists
                    if (existingScreenTrack) {
                        const oldSender = peerConnection.getSenders().find(s => s.track === existingScreenTrack);
                        if (oldSender) {
                            peerConnection.removeTrack(oldSender);
                        }
                    }
                    
                    peerConnection.addTrack(newVideoTrack, stream);
                    screenShareStream = stream;
                    isScreenSharingEnabled = true;
                    
                    if (dataChannel && dataChannel.readyState === "open") {
                        dataChannel.send(JSON.stringify({
                            type: "screen_share",
                            enabled: true
                        }));
                    }
                    
                    await renegotiate();
                    
                    newVideoTrack.onended = () => {
                        const screenShareButton = document.getElementById("screenShareButton");
                        if (screenShareButton) {
                            screenShareButton.innerHTML = 
                                `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <<path d="M13 3H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2v-3" />
                                    <<path d="M8 21h8" />
                                    <<path d="M12 17v4" />
                                    <<path d="M17 8l5-5" />
                                    <<path d="M17 3h5v5" />
                                </svg>`;
                        }
                        isScreenSharingEnabled = false;
                        screenShareStream = null;
                        
                        if (dataChannel && dataChannel.readyState === "open") {
                            dataChannel.send(JSON.stringify({
                                type: "screen_share",
                                enabled: false
                            }));
                        }
                    };
                }
            } catch (err) {
                console.error("User cancelled or error:", err);
                return;
            }
        }
    } else if (!enabled && isScreenSharingEnabled) {
        if (existingScreenTrack) {
            if (dataChannel && dataChannel.readyState === "open") {
                dataChannel.send(JSON.stringify({
                    type: "screen_share",
                    enabled: false
                }));
            }
            
            existingScreenTrack.stop();
            screenShareStream = null;
            isScreenSharingEnabled = false;
            
            const sender = peerConnection.getSenders().find(s => s.track === existingScreenTrack);
            if (sender) {
                peerConnection.removeTrack(sender);
            }
            
            await renegotiate();
        }
    }
}

async function renegotiate() {
    if (!peerConnection || !socketInstance) {
        return;
    }
    if (peerConnection.signalingState !== "stable") {
        return;
    }
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socketInstance.emit("offer", peerConnection.localDescription);
}

export function cleanupMedia() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    if (screenShareStream) {
        screenShareStream.getTracks().forEach(track => track.stop());
        screenShareStream = null;
    }
    isMicrophoneEnabled = true;
    isCameraEnabled = false;
    isScreenSharingEnabled = false;

    const localVideo = document.getElementById("local-video");
    const remoteVideo = document.getElementById("remote-video");
    const screenShareVideo = document.getElementById("screen-share");
    localVideo.srcObject = null;
    remoteVideo.srcObject = null;
    screenShareVideo.srcObject = null;
    localVideo.style.display = "none";
    remoteVideo.style.display = "none";
    screenShareVideo.style.display = "none";
}
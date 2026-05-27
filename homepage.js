let socket = null;
let currentUsername = null;
let pendingRequestRooms = new Set();

const usernameInput = document.getElementById("usernameInput");
const setUsernameButton = document.getElementById("setUsernameButton");
const mainContent = document.getElementById("mainContent");
const createRoomButton = document.getElementById("createRoomButton");
const roomsList = document.getElementById("roomsList");
const darkModeToggle = document.getElementById("darkModeToggle");
const body = document.body;

function initSocket() {
    socket = io({
        path: "/api/socket.io",
        transports: ["websocket"]
    });
    
    socket.on("connect", () => {
        if (window.roomListInterval) {
            clearInterval(window.roomListInterval);
        }
        window.roomListInterval = setInterval(() => {
            if (currentUsername) {
                refreshRoomList();
            }
        }, 5000);
    });

    socket.on("joinAccepted", (data) => {
        pendingRequestRooms.clear();
        window.location.href = `room.html?roomId=${data.roomId}&username=${currentUsername}`;
    });

    socket.on("joinDeclined", (data) => {
        pendingRequestRooms.delete(data.roomId);
        const message = data.reason ? data.reason : `Your request to join room ${data.roomId} was declined.`;
        alert(message);
        refreshRoomList();
    });
}


setUsernameButton.addEventListener("click", () => {
    const username = usernameInput.value.trim();
    if (!username) {
        alert("Please enter a username");
        return;
    }
    
    if (username.length > 20) {
        alert("Username must be 20 characters or less");
        return;
    }
    
    currentUsername = username;
    sessionStorage.setItem("chatUsername", username);
    
    socket.emit("setUsername", username, (response) => {
        if (response.success) {
            mainContent.style.display = "block";
            usernameInput.placeholder = `Current: ${username}`;
            usernameInput.value = '';
            refreshRoomList();
        } else {
            alert("Failed to set username. Please try again.");
        }
    });
});

usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        setUsernameButton.click();
    }
});

createRoomButton.addEventListener("click", () => {
    if (!currentUsername) return;
    
    createRoomButton.disabled = true;
    createRoomButton.textContent = "Creating...";
    
    socket.emit("createRoom", currentUsername, (response) => {
        if (response.success) {
            window.location.href = `room.html?roomId=${response.roomId}&username=${currentUsername}`;
        } else {
            alert("Failed to create room: " + response.error);
            createRoomButton.disabled = false;
            createRoomButton.textContent = "+ Create New Room";
        }
    });
});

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


function requestJoinRoom(roomId, creatorName) {
    if (!currentUsername) return;
    
    if (pendingRequestRooms.has(roomId)) {
        alert("You already have a pending request for this room. Please wait for a response.");
        return;
    }
    
    socket.emit("requestJoin", roomId, currentUsername, (response) => {
        if (response.success) {
            pendingRequestRooms.add(roomId);
            refreshRoomList();
            
            // Auto-remove pending request after 2 minutes (in case host never responds)
            setTimeout(() => {
                if (pendingRequestRooms.has(roomId)) {
                    pendingRequestRooms.delete(roomId);
                    refreshRoomList();
                }
            }, 120000);
        } else {
            alert("Failed to join room: " + response.error);
        }
    });
}

function refreshRoomList() {
    if (!socket) return;
    
    socket.emit("getRoomList", (response) => {
        const rooms = response.rooms;
        
        if (rooms.length === 0) {
            roomsList.innerHTML = '<p class="placeholder-text">No rooms available. Create one to get started!</p>';
            return;
        }
        
        roomsList.innerHTML = "";
        rooms.forEach(room => {
            const roomCard = document.createElement("div");
            roomCard.className = "room-card";
            
            const isPending = pendingRequestRooms.has(room.roomId);
            
            const memberStatus = isPending ? 'Request pending...' : `${room.memberCount}/2 members`;
            
            roomCard.innerHTML = `
                <div class="room-info">
                    <span class="room-creator">${room.creatorName}</span>
                    <span class="room-members">${memberStatus}</span>
                </div>
            `;
            
            roomCard.style.cursor = "pointer";
            roomCard.addEventListener("click", () => {
                if (!isPending) {
                    requestJoinRoom(room.roomId, room.creatorName);
                }
            });
            
            roomsList.appendChild(roomCard);
        });
    });
}

function checkStoredUsername() {
    const storedUsername = sessionStorage.getItem("chatUsername");
    if (storedUsername) {
        currentUsername = storedUsername;
        usernameInput.placeholder = `Current: ${storedUsername}`;
        usernameInput.value = '';
        mainContent.style.display = "block";
        
        socket.emit("setUsername", storedUsername, (response) => {
            if (response.success) {
                refreshRoomList();
            } else {
                mainContent.style.display = "none";
                usernameInput.placeholder = "Enter your username";
                alert("Failed to restore username. Please try again.");
            }
        });
    }
    else{
        mainContent.style.display = "none";
    }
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


initSocket();
checkStoredUsername();
checkStoredTheme();
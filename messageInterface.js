import { formatFileSize } from './fileTransfer.js';

let messageBox = null;
let currentUsername = null;
let dataChannel = null;
let displayedMessages = new Map(); 
let nextMessageId = 1;
let typingIndicatorElement = null;
let currentlyEditingMessageId = null;
let originalContentHTML = null;

export function setDataChannelMI(dc) {
    dataChannel = dc;
}

export function setupMessageInterface(messageBoxElement, username) {
    messageBox = messageBoxElement;
    currentUsername = username;
}



export function displayMessage({ 
    text = "", 
    sender = null, 
    isSent = false, 
    fileData = null, 
    messageId = null }) {
    const messageElement = document.createElement('div');
    messageId = messageId || nextMessageId++;
    const timeString = messageId ? formatMessageTime(messageId) : '';
    messageElement.setAttribute('data-message-id', messageId);
    messageElement.classList.add('message-bubble');
    messageElement.classList.add(isSent ? 'sent' : 'received'); 
    
    // File message
    if (fileData && fileData.name) {
    const isImage = fileData.type && fileData.type.startsWith('image/');
    
    if (isImage && fileData.blob) {
        // Image file
        const imageUrl = URL.createObjectURL(fileData.blob);
        messageElement.innerHTML = `
            <div class="file-container">
                <div class="file-info">
                    <div class="file-name-large">
                        ${fileData.name}
                        <span class="file-time">${timeString}</span>
                    </div>
                    <div class="file-size">${formatFileSize(fileData.size)}</div>
                    <img src="${imageUrl}" class="chat-image">
                </div>
                <button class="download-button icon-btn">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"">
                    <path d="M4.125 15V16C4.125 18.0531 5.75257 19.75 7.8 19.75H15.6C17.6474 19.75 19.275 18.0531 19.275 16V15H17.775V16C17.775 17.2607 16.7834 18.25 15.6 18.25H7.8C6.61657 18.25 5.625 17.2607 5.625 16V15H4.125Z"/>
    
                    <path d="M12.2914 16.4613L16.1914 11.4613L15.0086 10.5387L11.1086 15.5387L7.20862 11.4613L8.39138 10.5387L12.2914 15.5387Z"/>
    
                    <path d="M12.45 16V5H10.95V16H12.45Z"/>
                    </svg>
                </button>
                ${isSent ? `
                <button class="delete-message-button icon-btn" title="Delete">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 1.5V2.5H3C2.44772 2.5 2 2.94772 2 3.5V4.5C2 5.05228 2.44772 5.5 3 5.5H21C21.5523 5.5 22 5.05228 22 4.5V3.5C22 2.94772 21.5523 2.5 21 2.5H16V1.5C16 0.947715 15.5523 0.5 15 0.5H9C8.44772 0.5 8 0.947715 8 1.5Z"/> 
                        <path d="M3.9231 7.5H20.0767L19.1344 20.2216C19.0183 21.7882 17.7135 23 16.1426 23H7.85724C6.28636 23 4.98148 21.7882 4.86544 20.2216L3.9231 7.5Z"/>
                    </svg>
                </button>
                ` : ''}
            </div>
        `;
        const img = messageElement.querySelector('.chat-image');
        if (img) {
            img.onclick = () => window.open(imageUrl, '_blank');
        }
    } else {
        // Non-image file
        messageElement.innerHTML = `
            <div class="file-container">
                <div class="file-info">
                    <div class="file-name-large">
                        ${fileData.name}
                        <span class="file-time">${timeString}</span>
                    </div>
                    <div class="file-size">${formatFileSize(fileData.size)}</div>
                </div>
                <button class="download-button icon-btn">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                    <path d="M4.125 15V16C4.125 18.0531 5.75257 19.75 7.8 19.75H15.6C17.6474 19.75 19.275 18.0531 19.275 16V15H17.775V16C17.775 17.2607 16.7834 18.25 15.6 18.25H7.8C6.61657 18.25 5.625 17.2607 5.625 16V15H4.125Z"/>
    
                    <path d="M12.2914 16.4613L16.1914 11.4613L15.0086 10.5387L11.1086 15.5387L7.20862 11.4613L8.39138 10.5387L12.2914 15.5387Z"/>
    
                    <path d="M12.45 16V5H10.95V16H12.45Z"/>
                    </svg>
                </button>
                ${isSent ? `
                <button class="delete-message-button icon-btn" title="Delete">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 1.5V2.5H3C2.44772 2.5 2 2.94772 2 3.5V4.5C2 5.05228 2.44772 5.5 3 5.5H21C21.5523 5.5 22 5.05228 22 4.5V3.5C22 2.94772 21.5523 2.5 21 2.5H16V1.5C16 0.947715 15.5523 0.5 15 0.5H9C8.44772 0.5 8 0.947715 8 1.5Z"/> 
                        <path d="M3.9231 7.5H20.0767L19.1344 20.2216C19.0183 21.7882 17.7135 23 16.1426 23H7.85724C6.28636 23 4.98148 21.7882 4.86544 20.2216L3.9231 7.5Z"/>
                    </svg>
                </button>
                ` : ''}
            </div>
        `;
        const downloadbutton = messageElement.querySelector('.download-button');

        if (downloadbutton) {
            downloadbutton.onclick = () => {
                const url = URL.createObjectURL(fileData.blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = fileData.name;
                link.click();
                URL.revokeObjectURL(url);
            };
        }
    }
    } 
    // Text message
    else {
        messageElement.innerHTML = `
            <div class="message-row">
                <div class="message-content">
                    ${text}
                    ${timeString ? `<span class="message-time">${timeString}</span>` : ''}
                </div>
                ${isSent ? `
                <div class="message-buttons">
                    <button class="edit-message-button icon-btn" title="Edit">
                        <svg viewBox="0 0 16 16" fill="currentColor">
                        <path d="M8.29289 3.70711L1 11V15H5L12.2929 7.70711L8.29289 3.70711Z"/>
                        <path d="M9.70711 2.29289L13.7071 6.29289L15.1716 4.82843C15.702 4.29799 16 3.57857 16 2.82843C16 1.26633 14.7337 0 13.1716 0C12.4214 0 11.702 0.297995 11.1716 0.828428L9.70711 2.29289Z"/>
                    </svg></button>
                    <button class="save-edit-button icon-btn" style="display: none;" title="Save">
                        <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><path d="M34.459 1.375a2.999 2.999 0 0 0-4.149.884L13.5 28.17l-8.198-7.58a2.999 2.999 0 1 0-4.073 4.405l10.764 9.952s.309.266.452.359a2.999 2.999 0 0 0 4.15-.884L35.343 5.524a2.999 2.999 0 0 0-.884-4.149z"></path>
                    </svg></button>
                    <button class="cancel-edit-button icon-btn" style="display: none;" title="Cancel">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.3 5.7a1 1 0 0 0-1.4 0L12 10.6 7.1 5.7a1 1 0 1 0-1.4 1.4L10.6 12l-4.9 4.9a1 1 0 1 0 1.4 1.4L12 13.4l4.9 4.9a1 1 0 0 0 1.4-1.4L13.4 12l4.9-4.9a1 1 0 0 0 0-1.4z"/>
                    </svg></button>
                    <button class="delete-message-button icon-btn" title="Delete">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 1.5V2.5H3C2.44772 2.5 2 2.94772 2 3.5V4.5C2 5.05228 2.44772 5.5 3 5.5H21C21.5523 5.5 22 5.05228 22 4.5V3.5C22 2.94772 21.5523 2.5 21 2.5H16V1.5C16 0.947715 15.5523 0.5 15 0.5H9C8.44772 0.5 8 0.947715 8 1.5Z"/> 
                        <path d="M3.9231 7.5H20.0767L19.1344 20.2216C19.0183 21.7882 17.7135 23 16.1426 23H7.85724C6.28636 23 4.98148 21.7882 4.86544 20.2216L3.9231 7.5Z"/>
                    </svg></button>
                </div>
                ` : ''}
            </div>
        `;
        if (isSent) {
            const editButton = messageElement.querySelector('.edit-message-button');
            const saveButton = messageElement.querySelector('.save-edit-button');
            const cancelButton = messageElement.querySelector('.cancel-edit-button');
            const contentDiv = messageElement.querySelector('.message-content');
        
            editButton.onclick = () => {
                const textNode = contentDiv.childNodes[0];
                const currentText = textNode ? textNode.textContent.trim() : "";
                enterEditMode(messageElement, contentDiv, currentText, editButton, saveButton, cancelButton, deleteButton, messageId);
            };
        }
    }
    const deleteButton = messageElement.querySelector('.delete-message-button');
    if (deleteButton){
        deleteButton.onclick = () => {
            deleteMessage(messageId);
        };
    }
    
    messageBox.appendChild(messageElement);
    messageBox.scrollTop = messageBox.scrollHeight;
    displayedMessages.set(messageId, messageElement);
    
    return messageId;
}

export function deleteMessage(messageId) {
    const messageElement = displayedMessages.get(messageId);
    if (messageElement) {
        messageElement.remove();
        displayedMessages.delete(messageId);
    }
    
    if (dataChannel && dataChannel.readyState === "open") {
        const deleteData = JSON.stringify({
            type: "delete_message",
            messageId: messageId
        });
        dataChannel.send(deleteData);
    }
}

export function showTypingIndicator(senderName) {
    if (typingIndicatorElement) {
        typingIndicatorElement.remove();
    }
    
    typingIndicatorElement = document.createElement('div');
    typingIndicatorElement.id = "typing-indicator";
    typingIndicatorElement.className = "typing-indicator";
    typingIndicatorElement.textContent = `${senderName} is typing...`;
    
    messageBox.appendChild(typingIndicatorElement);
    messageBox.scrollTop = messageBox.scrollHeight;
}

export function hideTypingIndicator() {
    if (typingIndicatorElement) {
        typingIndicatorElement.remove();
        typingIndicatorElement = null;
    }
}

function enterEditMode(messageElement, contentDiv, originalText, editButton, saveButton, cancelButton, deleteButton, messageId) {
    if (currentlyEditingMessageId) return;
    const currentText =  originalText;

    currentlyEditingMessageId = messageId;
    originalContentHTML = contentDiv.innerHTML;
    
    editButton.style.display = 'none';
    deleteButton.style.display = 'none';
    saveButton.style.display = 'inline-block';
    cancelButton.style.display = 'inline-block';
    
    // Replace content with textarea
    const textarea = document.createElement('textarea');
    textarea.value = currentText;
    textarea.maxLength = 200;
    textarea.className = 'edit-textarea';
    
    contentDiv.innerHTML = '';
    contentDiv.appendChild(textarea);
    textarea.focus();
    
    saveButton.onclick = () => {
        const newText = textarea.value.trim();
        if (!newText) {
            cancelEdit(messageElement, contentDiv, editButton, saveButton, cancelButton, deleteButton);
            return;
        }
        
        if (dataChannel && dataChannel.readyState === "open") {
            dataChannel.send(JSON.stringify({
                type: "edit_message",
                messageId: messageId,
                newText: newText
            }));
        }
        
        exitEditMode(messageElement, contentDiv, newText, editButton, saveButton, cancelButton, deleteButton, originalContentHTML);
        currentlyEditingMessageId = null;
    };
    
    cancelButton.onclick = () => {
        cancelEdit(messageElement, contentDiv, editButton, saveButton, cancelButton, deleteButton);
    };
}

function cancelEdit(messageElement, contentDiv, editButton, saveButton, cancelButton, deleteButton) {
    contentDiv.innerHTML = originalContentHTML;
    
    editButton.style.display = 'inline-block';
    deleteButton.style.display = 'inline-block';
    saveButton.style.display = 'none';
    cancelButton.style.display = 'none';
    
    currentlyEditingMessageId = null;
    originalContentHTML = null;
}

function exitEditMode(messageElement, contentDiv, newText, editButton, saveButton, cancelButton, deleteButton, originalMessageHTML) {
    contentDiv.innerHTML = originalMessageHTML;
    const textNode = contentDiv.childNodes[0];
    if (textNode && textNode.nodeType === Node.TEXT_NODE) {
        textNode.textContent = ` ${newText} `;
    }
    
    editButton.style.display = 'inline-block';
    deleteButton.style.display = 'inline-block';
    saveButton.style.display = 'none';
    cancelButton.style.display = 'none';
    
    currentlyEditingMessageId = null;
    originalContentHTML = null;
}



function formatMessageTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export { displayedMessages, currentlyEditingMessageId};
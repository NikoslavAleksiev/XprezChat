import { displayMessage } from './messageInterface.js';
export const FileTransfer = {
    receivingFile: false,
    fileChunks: [],
    fileMetadata: null,
    currentFileMessageElement: null,
    
    handleMetadata(data) {
        try {
            const parsed = JSON.parse(data);
            if (parsed.type === "file_metadata") {
                this.startReceiving(parsed);
                return true;
            }
        } catch (e) {
            return false;
        }
        return false;
    },
    
    startReceiving(metadata) {
        this.receivingFile = true;
        this.fileMetadata = metadata;
        this.fileChunks = [];
        
        const messageBox = document.getElementById("msg-box");
        this.currentFileMessageElement = document.createElement('div');
        this.currentFileMessageElement.className = 'file-progress-container';
        this.currentFileMessageElement.innerHTML = `
            <div class="file-progress-content">
                <div class="file-progress-info">
                    <div class="file-progress-name">${metadata.fileName}</div>
                    <div class="file-progress-text">Receiving... 0%</div>
                </div>
            </div>
        `;
        messageBox.appendChild(this.currentFileMessageElement);
        messageBox.scrollTop = messageBox.scrollHeight;
    },
    
    handleChunk(data) {
    if (!this.receivingFile) return false;
    
    this.fileChunks.push(data);
    const receivedBytes = this.fileChunks.reduce((total, chunk) => total + chunk.byteLength, 0);
    const percentage = Math.round((receivedBytes / this.fileMetadata.fileSize) * 100);
    
    // Update progress every 5%
    if (percentage % 5 === 0 || percentage === 100) {
        const progressDiv = this.currentFileMessageElement?.querySelector('.file-progress-text');
        if (progressDiv) {
            progressDiv.textContent = `Receiving... ${percentage}%`;
        }
    }
    
    if (receivedBytes >= this.fileMetadata.fileSize) {
        this.completeReceiving();
    }
    return true;
    },
    
    completeReceiving() {
        const completeFile = new Blob(this.fileChunks, { type: this.fileMetadata.fileType || 'application/octet-stream' });
        const fileName = this.fileMetadata.fileName;
        const fileSize = this.fileMetadata.fileSize;
        const fileType = this.fileMetadata.fileType;
        const messageId = this.fileMetadata.messageId || Date.now();
    
        // Deletes old progress message to replace with the completed one
        if (this.currentFileMessageElement) {
            this.currentFileMessageElement.remove();
        }
    
        displayMessage({
            isSent: false,
            messageId: messageId,
            fileData: {
                name: fileName,
                size: fileSize,
                blob: completeFile,
                type: fileType
            }
        });
    
        this.reset();
    },

    reset() {
        this.receivingFile = false;
        this.fileChunks = [];
        this.fileMetadata = null;
        this.currentFileMessageElement = null;
    }
};

export function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
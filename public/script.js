const socket = io();
let roomId = '';
let peer;
let localStream;

// Join Room
function joinRoom() {
  roomId = document.getElementById('roomIdInput').value.trim();
  if (!roomId) return alert('Enter a room ID');

  fetch('/api/join-room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomId })
  }).then(() => {
    document.getElementById('room').style.display = 'block';
    document.getElementById('roomDisplay').innerText = roomId;
    socket.emit('join-room', roomId);
    initPeer();
  });
}

// Load YouTube Video
function loadVideo() {
  const input = document.getElementById('videoIdInput').value.trim();
  const videoId = extractYouTubeID(input);
  if (videoId) {
    player.loadVideoById(videoId);
    socket.emit('video-control', { roomId, action: 'load', videoId });
  }
}

function extractYouTubeID(url) {
  const match = url.match(/(?:v=|\/)([0-9A-Za-z_-]{11})/);
  return match ? match[1] : url;
}

// YouTube Player API
let player;
function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', {
    height: '390', width: '640',
    videoId: '',
    events: {
      onReady: (e) => console.log('YouTube Player Ready')
    }
  });
}

// Video Control
function sendControl(action) {
  const time = player.getCurrentTime();
  socket.emit('video-control', { roomId, action, time });
}

// Chat
function sendMessage() {
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  if (message) {
    addChatMessage(`You: ${message}`);
    socket.emit('chat-message', { roomId, message });
    input.value = '';
  }
}

function addChatMessage(msg) {
  const chat = document.getElementById('chat-messages');
  const p = document.createElement('p');
  p.innerText = msg;
  chat.appendChild(p);
  chat.scrollTop = chat.scrollHeight;
}

// Emoji Reactions
function sendReaction(emoji) {
  addChatMessage(`🔁 ${emoji}`);
  socket.emit('chat-message', { roomId, message: emoji });
}

// Quick Messages
function sendQuickMessage(text) {
  addChatMessage(`🔁 ${text}`);
  socket.emit('chat-message', { roomId, message: text });
}

// Screen Sharing
async function startScreenShare() {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  const video = document.createElement('video');
  video.srcObject = stream;
  video.autoplay = true;
  document.getElementById('screen-container').appendChild(video);
}

// Voice Call (PeerJS)
function initPeer() {
  peer = new Peer(undefined, {
    host: '192.168.0.105',
    port: 9000,
    path: '/'
  });

  peer.on('open', id => {
    socket.emit('register-voice-id', { roomId, peerId: id });
  });

  peer.on('call', call => {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      call.answer(stream);
      call.on('stream', remoteStream => {
        addVoice(remoteStream);
      });
    });
  });

  socket.on('user-joined-voice', peerId => {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      localStream = stream;
      const call = peer.call(peerId, stream);
      call.on('stream', remoteStream => {
        addVoice(remoteStream);
      });
    });
  });
}

function addVoice(stream) {
  const audio = document.createElement('audio');
  audio.srcObject = stream;
  audio.autoplay = true;
  document.body.appendChild(audio);
}

function startVoiceCall() {
  socket.emit('request-voice-call', { roomId });
}

function stopVoiceCall() {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
  }
  document.querySelectorAll('audio').forEach(el => el.remove());
}

// Socket Listeners
socket.on('video-control', ({ action, time, videoId }) => {
  if (action === 'play') player.playVideo();
  else if (action === 'pause') player.pauseVideo();
  else if (action === 'load' && videoId) player.loadVideoById(videoId);
});

socket.on('chat-message', msg => addChatMessage(`Stranger: ${msg}`));

socket.on('receive-voice-call', ({ fromPeerId }) => {
  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    const call = peer.call(fromPeerId, stream);
    call.on('stream', remoteStream => {
      addVoice(remoteStream);
    });
  });
});

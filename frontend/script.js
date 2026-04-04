// ===================================
// 🚀 AI Chat Application — Frontend Logic
// ===================================

// ===================================
// 📦 DOM Element References
// ===================================
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const stopBtn = document.getElementById('stopBtn');
const attachBtn = document.getElementById('attachBtn');
const imageInput = document.getElementById('imageInput');
const imagePreviewContainer = document.getElementById('imagePreviewContainer');
const imagePreview = document.getElementById('imagePreview');
const imageRemoveBtn = document.getElementById('imageRemoveBtn');
const welcomeScreen = document.getElementById('welcomeScreen');
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const newChatBtn = document.getElementById('newChatBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const historyList = document.getElementById('historyList');

// ===================================
// 📊 Application State
// ===================================
let isGenerating = false;        // Whether AI is currently generating a response
let currentController = null;     // AbortController for cancelling ongoing requests
let selectedImageFile = null;     // Currently selected image file for upload
let chatHistory = [];             // Array of chat objects for sidebar history
let currentChatId = null;         // ID of the active chat

// Backend API URL Configuration
// In production: Set window.BACKEND_URL before this script loads
// Or in Vercel: Set environment variable VITE_BACKEND_URL
let API_BASE;

if (typeof window !== 'undefined' && window.BACKEND_URL) {
  // Use window variable if set
  API_BASE = window.BACKEND_URL;
} else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
  // Development: use localhost
  API_BASE = 'http://localhost:3000';
} else {
  // Production: use environment variable or fallback
  API_BASE = 'YOUR_RENDER_BACKEND_URL_HERE'; // Update this with your Render URL
}

// ===================================
// 🎨 Initialize Application
// ===================================
function init() {
  // Load chat history from localStorage
  loadChatHistory();

  // Auto-resize textarea as user types
  chatInput.addEventListener('input', handleInputChange);

  // Send on Enter (Shift+Enter for new line)
  chatInput.addEventListener('keydown', handleKeyDown);

  // Send button click
  sendBtn.addEventListener('click', sendMessage);

  // Stop generation button
  stopBtn.addEventListener('click', stopGeneration);

  // Image upload handlers
  attachBtn.addEventListener('click', () => imageInput.click());
  imageInput.addEventListener('change', handleImageSelect);
  imageRemoveBtn.addEventListener('click', removeSelectedImage);

  // Sidebar controls
  sidebarToggle.addEventListener('click', toggleSidebar);
  newChatBtn.addEventListener('click', startNewChat);
  clearHistoryBtn.addEventListener('click', clearAllHistory);

  // Theme toggle button
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
    // Initialize theme on page load
    initializeTheme();
  }

  // Suggestion cards
  document.querySelectorAll('.suggestion-card').forEach(card => {
    card.addEventListener('click', () => {
      const message = card.getAttribute('data-message');
      chatInput.value = message;
      handleInputChange();
      sendMessage();
    });
  });

  // Close sidebar on overlay click (mobile)
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('sidebar-overlay')) {
      closeSidebar();
    }
  });

  // Scroll event listener to show/hide scroll-to-bottom button
  chatMessages.addEventListener('scroll', handleChatScroll);

  // Setup keyboard shortcuts for scrolling
  setupScrollKeyboardShortcuts();

  // Scroll-to-bottom button event listener
  const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
  if (scrollToBottomBtn) {
    scrollToBottomBtn.addEventListener('click', scrollToBottom);
  }

  // Focus input on load
  chatInput.focus();
}

// ===================================// 🌙 Theme Management (Light/Dark Mode)
// ===================================

/**
 * Initialize theme based on localStorage preference
 */
function initializeTheme() {
  const savedTheme = localStorage.getItem('app-theme') || 'dark';
  applyTheme(savedTheme);
}

/**
 * Apply theme and update UI
 */
function applyTheme(theme) {
  const body = document.body;
  const sunIcon = document.querySelector('.sun-icon');
  const moonIcon = document.querySelector('.moon-icon');

  if (theme === 'light') {
    body.classList.add('light-mode');
    if (sunIcon) sunIcon.style.display = 'block';
    if (moonIcon) moonIcon.style.display = 'none';
  } else {
    body.classList.remove('light-mode');
    if (sunIcon) sunIcon.style.display = 'none';
    if (moonIcon) moonIcon.style.display = 'block';
  }

  localStorage.setItem('app-theme', theme);
}

/**
 * Toggle between light and dark theme
 */
function toggleTheme() {
  const currentTheme = localStorage.getItem('app-theme') || 'dark';
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  applyTheme(newTheme);
}

// ===================================// 📜 Advanced Scroll Functions
// ===================================

/**
 * Scroll to the bottom of chat messages
 */
function scrollToBottom() {
  requestAnimationFrame(() => {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  });
}

/**
 * Scroll up by one viewport height
 */
function scrollUp() {
  const scrollDistance = chatMessages.clientHeight * 0.8; // Scroll 80% of viewport
  chatMessages.scrollTop = Math.max(0, chatMessages.scrollTop - scrollDistance);
}

/**
 * Scroll down by one viewport height
 */
function scrollDown() {
  const scrollDistance = chatMessages.clientHeight * 0.8; // Scroll 80% of viewport
  chatMessages.scrollTop = Math.min(
    chatMessages.scrollHeight - chatMessages.clientHeight,
    chatMessages.scrollTop + scrollDistance
  );
}

/**
 * Check if scrolled to bottom and show/hide button
 */
function handleChatScroll() {
  const isAtBottom =
    Math.abs(
      chatMessages.scrollHeight -
      (chatMessages.scrollTop + chatMessages.clientHeight)
    ) < 10; // 10px threshold

  // Show scroll-to-bottom button if not at bottom
  const scrollBtn = document.getElementById('scrollToBottomBtn');
  if (scrollBtn) {
    scrollBtn.style.display = isAtBottom ? 'none' : 'flex';
  }
}

/**
 * Keyboard shortcuts for scrolling
 */
function setupScrollKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Page Down - scroll down
    if (e.code === 'PageDown' && !chatInput.disabled) {
      e.preventDefault();
      scrollDown();
    }
    // Page Up - scroll up
    if (e.code === 'PageUp' && !chatInput.disabled) {
      e.preventDefault();
      scrollUp();
    }
    // End key - go to bottom
    if (e.code === 'End' && e.ctrlKey && !chatInput.disabled) {
      e.preventDefault();
      scrollToBottom();
    }
    // Home key - go to top
    if (e.code === 'Home' && e.ctrlKey && !chatInput.disabled) {
      e.preventDefault();
      chatMessages.scrollTop = 0;
    }
  });
}

// ===================================
// 📝 Input Handling
// ===================================

/**
 * Handles textarea input changes:
 * - Auto-resize to fit content
 * - Enable/disable send button
 */
function handleInputChange() {
  // Auto-resize textarea
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 200) + 'px';

  // Enable send button if there's text or image
  const hasContent = chatInput.value.trim() !== '' || selectedImageFile;
  sendBtn.classList.toggle('active', hasContent);
  sendBtn.disabled = !hasContent;
}

/**
 * Handle keyboard shortcuts
 */
function handleKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!isGenerating && (chatInput.value.trim() || selectedImageFile)) {
      sendMessage();
    }
  }
}

// ===================================
// 📸 Image Upload Handling
// ===================================

/**
 * Handle image file selection
 */
function handleImageSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  // Validate file size (10MB max)
  if (file.size > 10 * 1024 * 1024) {
    alert('Image must be less than 10MB');
    return;
  }

  selectedImageFile = file;

  // Show image preview
  const reader = new FileReader();
  reader.onload = (e) => {
    imagePreview.src = e.target.result;
    imagePreviewContainer.classList.add('active');
  };
  reader.readAsDataURL(file);

  // Enable send button
  sendBtn.classList.add('active');
  sendBtn.disabled = false;

  // Reset file input so same file can be selected again
  imageInput.value = '';
}

/**
 * Remove selected image
 */
function removeSelectedImage() {
  selectedImageFile = null;
  imagePreview.src = '';
  imagePreviewContainer.classList.remove('active');
  imageInput.value = '';
  handleInputChange();
}

// ===================================
// 💬 Message Sending & Receiving
// ===================================

/**
 * Send user message to the backend
 */
async function sendMessage() {
  const messageText = chatInput.value.trim();

  // Validate: need at least text or image
  if (!messageText && !selectedImageFile) return;

  // Prevent sending while generating
  if (isGenerating) return;

  // Hide welcome screen
  if (welcomeScreen) {
    welcomeScreen.style.display = 'none';
  }

  // Display user message in the chat
  const imageDataUrl = selectedImageFile ? imagePreview.src : null;
  addMessageToChat('user', messageText, imageDataUrl);

  // Clear input and image
  chatInput.value = '';
  chatInput.style.height = 'auto';
  const imageFile = selectedImageFile; // Keep reference before clearing
  removeSelectedImage();
  handleInputChange();

  // Show typing indicator and switch to generating state
  const aiMessageEl = addMessageToChat('assistant', '', null, true);
  setGeneratingState(true);

  // Create AbortController to allow cancelling the request
  currentController = new AbortController();

  try {
    // Build the request body
    const formData = new FormData();
    formData.append('message', messageText || 'What is in this image?');

    // Attach image if selected
    if (imageFile) {
      formData.append('image', imageFile);
    }

    // Make the streaming request to backend
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      body: formData,
      signal: currentController.signal
    });

    // Check if response is OK
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(errorData.message || `Server error: ${response.status}`);
    }

    // Process the SSE (Server-Sent Events) stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullResponse = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // Decode the chunk and add to buffer
      buffer += decoder.decode(value, { stream: true });

      // Process complete lines from the buffer
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete last line in buffer

      for (const line of lines) {
        const trimmedLine = line.trim();
        if (!trimmedLine) continue;

        // Check for end of stream
        if (trimmedLine === 'data: [DONE]') {
          // Render the full markdown response
          updateMessageContent(aiMessageEl, fullResponse, false);
          addCodeCopyButtons(aiMessageEl);
          break;
        }

        // Parse the SSE data
        if (trimmedLine.startsWith('data: ')) {
          try {
            const jsonStr = trimmedLine.slice(6);
            const data = JSON.parse(jsonStr);

            // Check for error
            if (data.error) {
              throw new Error(data.message || 'AI Error');
            }

            // Append the new token
            if (data.token) {
              fullResponse += data.token;
              // Update the display with streaming content (show cursor)
              updateMessageContent(aiMessageEl, fullResponse, true);
              // Auto-scroll to bottom
              scrollToBottom();
            }
          } catch (parseError) {
            if (parseError.message === 'AI Error' || parseError.message.startsWith('AI API Error')) {
              throw parseError;
            }
            // Skip malformed JSON
          }
        }
      }
    }

    // Save to chat history
    saveChatToHistory(messageText, fullResponse);

  } catch (error) {
    // Handle cancellation
    if (error.name === 'AbortError') {
      updateMessageContent(aiMessageEl, '*Generation stopped by user.*', false);
    } else {
      // Show error message
      console.error('Chat Error:', error);
      const errorHtml = `<div class="error-message">⚠️ ${escapeHtml(error.message)}</div>`;
      const textEl = aiMessageEl.querySelector('.message-text');
      if (textEl) textEl.innerHTML = errorHtml;
    }
  } finally {
    setGeneratingState(false);
    currentController = null;
    scrollToBottom();
  }
}

/**
 * Stop the ongoing generation
 */
function stopGeneration() {
  if (currentController) {
    currentController.abort();
  }
}

// ===================================
// 🎨 UI Rendering Functions
// ===================================

/**
 * Add a message bubble to the chat
 * @param {string} role - 'user' or 'assistant'
 * @param {string} text - Message text
 * @param {string|null} imageUrl - Optional image data URL
 * @param {boolean} isStreaming - Show typing indicator initially
 * @returns {HTMLElement} - The message row element
 */
function addMessageToChat(role, text, imageUrl = null, isStreaming = false) {
  const row = document.createElement('div');
  row.className = `message-row ${role}`;

  const avatarText = role === 'user' ? 'U' : 'AI';

  let imageHtml = '';
  if (imageUrl) {
    imageHtml = `<img class="message-image" src="${imageUrl}" alt="Uploaded image">`;
  }

  let contentHtml = '';
  if (isStreaming) {
    // Show typing indicator
    contentHtml = `
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    `;
  } else {
    contentHtml = role === 'user' ? escapeHtml(text) : renderMarkdown(text);
  }

  row.innerHTML = `
    <div class="message-content">
      <div class="message-avatar">${avatarText}</div>
      <div class="message-body">
        ${imageHtml}
        <div class="message-text">${contentHtml}</div>
      </div>
    </div>
  `;

  chatMessages.appendChild(row);
  scrollToBottom();
  return row;
}

/**
 * Update the message content during streaming
 */
function updateMessageContent(messageEl, text, isStreaming) {
  const textEl = messageEl.querySelector('.message-text');
  if (!textEl) return;

  let html = renderMarkdown(text);

  // Add streaming cursor if still streaming
  if (isStreaming) {
    html = `<span class="streaming-cursor">${html}</span>`;
  }

  textEl.innerHTML = html;
}

/**
 * Add copy buttons to code blocks
 */
function addCodeCopyButtons(messageEl) {
  const codeBlocks = messageEl.querySelectorAll('pre');
  codeBlocks.forEach(pre => {
    // Wrap in a container
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper';
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);

    // Add copy button
    const copyBtn = document.createElement('button');
    copyBtn.className = 'copy-code-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      const code = pre.querySelector('code')?.textContent || pre.textContent;
      navigator.clipboard.writeText(code).then(() => {
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
          copyBtn.classList.remove('copied');
        }, 2000);
      });
    });
    wrapper.appendChild(copyBtn);
  });
}

/**
 * Toggle generating state (show/hide stop button, disable input)
 */
function setGeneratingState(generating) {
  isGenerating = generating;
  sendBtn.style.display = generating ? 'none' : 'flex';
  stopBtn.style.display = generating ? 'flex' : 'none';
  chatInput.disabled = generating;

  if (!generating) {
    chatInput.focus();
  }
}



// ===================================
// 📝 Markdown Rendering
// ===================================

/**
 * Simple markdown to HTML renderer
 * Handles: code blocks, inline code, bold, italic, headers,
 * lists, blockquotes, links, horizontal rules, tables
 */
function renderMarkdown(text) {
  if (!text) return '';

  let html = text;

  // First, extract and protect code blocks from other processing
  const codeBlocks = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    const index = codeBlocks.length;
    codeBlocks.push(`<pre><code class="language-${lang || 'text'}">${escapeHtml(code.trim())}</code></pre>`);
    return `%%CODEBLOCK_${index}%%`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers (## heading)
  html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Blockquotes
  html = html.replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>');

  // Horizontal rule
  html = html.replace(/^---$/gm, '<hr>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Unordered lists
  html = html.replace(/^[\*\-] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, (match) => `<ul>${match}</ul>`);

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Tables (simple markdown tables)
  html = html.replace(/^\|(.+)\|$/gm, (match, content) => {
    const cells = content.split('|').map(c => c.trim());
    if (cells.every(c => /^[-:]+$/.test(c))) {
      return ''; // Skip separator row
    }
    const cellHtml = cells.map(c => `<td>${c}</td>`).join('');
    return `<tr>${cellHtml}</tr>`;
  });
  html = html.replace(/(<tr>.*<\/tr>\n?)+/g, (match) => `<table>${match}</table>`);

  // Paragraphs — wrap remaining lines
  html = html.replace(/^(?!<[a-z]|%%CODEBLOCK)(.+)$/gm, '<p>$1</p>');

  // Restore code blocks
  codeBlocks.forEach((block, i) => {
    html = html.replace(`%%CODEBLOCK_${i}%%`, block);
  });

  // Clean up empty paragraphs and extra whitespace
  html = html.replace(/<p>\s*<\/p>/g, '');
  html = html.replace(/\n{3,}/g, '\n\n');

  return html;
}

/**
 * Escape HTML special characters to prevent XSS
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ===================================
// 📜 Chat History (Sidebar)
// ===================================

/**
 * Load chat history from localStorage
 */
function loadChatHistory() {
  try {
    const saved = localStorage.getItem('ai_chat_history');
    if (saved) {
      chatHistory = JSON.parse(saved);
      renderHistoryList();
    }
  } catch (e) {
    console.warn('Failed to load chat history:', e);
  }
}

/**
 * Save a chat entry to history
 */
function saveChatToHistory(userMessage, aiResponse) {
  if (!userMessage) return;

  const chatEntry = {
    id: currentChatId || Date.now().toString(),
    title: userMessage.slice(0, 50) + (userMessage.length > 50 ? '...' : ''),
    timestamp: Date.now(),
    messages: [
      { role: 'user', content: userMessage },
      { role: 'assistant', content: aiResponse }
    ]
  };

  // Update or add to history
  const existingIndex = chatHistory.findIndex(c => c.id === chatEntry.id);
  if (existingIndex >= 0) {
    chatHistory[existingIndex].messages.push(
      { role: 'user', content: userMessage },
      { role: 'assistant', content: aiResponse }
    );
  } else {
    currentChatId = chatEntry.id;
    chatHistory.unshift(chatEntry);
  }

  // Keep only last 50 chats
  chatHistory = chatHistory.slice(0, 50);

  // Save to localStorage
  try {
    localStorage.setItem('ai_chat_history', JSON.stringify(chatHistory));
  } catch (e) {
    console.warn('Failed to save chat history:', e);
  }

  renderHistoryList();
}

/**
 * Render the sidebar history list
 */
function renderHistoryList() {
  historyList.innerHTML = '';

  chatHistory.forEach(chat => {
    const item = document.createElement('div');
    item.className = `history-item${chat.id === currentChatId ? ' active' : ''}`;
    item.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span class="history-item-text">${escapeHtml(chat.title)}</span>
    `;
    item.addEventListener('click', () => loadChat(chat.id));
    historyList.appendChild(item);
  });
}

/**
 * Load a specific chat from history
 */
function loadChat(chatId) {
  const chat = chatHistory.find(c => c.id === chatId);
  if (!chat) return;

  currentChatId = chatId;

  // Clear current chat display
  chatMessages.innerHTML = '';
  if (welcomeScreen) welcomeScreen.style.display = 'none';

  // Re-render all messages
  chat.messages.forEach(msg => {
    addMessageToChat(msg.role, msg.content);
    if (msg.role === 'assistant') {
      const lastRow = chatMessages.lastElementChild;
      addCodeCopyButtons(lastRow);
    }
  });

  // Reset conversation on backend
  fetch(`${API_BASE}/api/chat/reset`, { method: 'POST' });

  renderHistoryList();
  closeSidebar();
}

/**
 * Start a new chat
 */
function startNewChat() {
  currentChatId = null;
  chatMessages.innerHTML = '';

  // Show welcome screen again
  if (welcomeScreen) {
    chatMessages.appendChild(welcomeScreen);
    welcomeScreen.style.display = 'flex';
  }

  // Reset backend conversation
  fetch(`${API_BASE}/api/chat/reset`, { method: 'POST' });

  renderHistoryList();
  closeSidebar();
  chatInput.focus();
}

/**
 * Clear all chat history
 */
function clearAllHistory() {
  if (!confirm('Clear all chat history?')) return;
  chatHistory = [];
  localStorage.removeItem('ai_chat_history');
  renderHistoryList();
  startNewChat();
}

// ===================================
// 📱 Sidebar Toggle (Mobile)
// ===================================

function toggleSidebar() {
  sidebar.classList.toggle('open');

  // Add/remove overlay
  let overlay = document.querySelector('.sidebar-overlay');
  if (sidebar.classList.contains('open')) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay active';
      document.body.appendChild(overlay);
    } else {
      overlay.classList.add('active');
    }
  } else {
    if (overlay) overlay.classList.remove('active');
  }
}

function closeSidebar() {
  sidebar.classList.remove('open');
  const overlay = document.querySelector('.sidebar-overlay');
  if (overlay) overlay.classList.remove('active');
}

// ===================================
// 🏁 Initialize when DOM is ready
// ===================================
document.addEventListener('DOMContentLoaded', init);

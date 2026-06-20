// Frontend state
let allNotes = [];
let selectedNotes = new Set();
let activeFilter = 'all';
let searchQuery = '';

// DOM Elements
const timelineContainer = document.getElementById('timeline-container');
const loadingState = document.getElementById('loading-state');
const refreshBtn = document.getElementById('refresh-btn');
const lastUpdatedText = document.getElementById('last-updated-text');
const searchInput = document.getElementById('search-input');
const filterButtons = document.querySelectorAll('.tag-btn');
const selectionBar = document.getElementById('selection-bar');
const selectedCountEl = document.getElementById('selected-count');
const bulkTweetBtn = document.getElementById('bulk-tweet-btn');
const clearSelectionBtn = document.getElementById('clear-selection-btn');

// Modal DOM Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounterText = document.getElementById('char-counter-text');
const charProgressRing = document.getElementById('char-progress-ring');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const shareTweetBtn = document.getElementById('share-tweet-btn');
const hashtagChips = document.querySelectorAll('.hashtag-chip');
const toastContainer = document.getElementById('toast-container');

// SVG Ring Circumference
const ringRadius = 10;
const ringCircumference = 2 * Math.PI * ringRadius;
charProgressRing.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchNotes();
    setupEventListeners();
});

// Event Listeners Configuration
function setupEventListeners() {
    // Refresh button
    refreshBtn.addEventListener('click', () => {
        fetchNotes(true);
    });

    // Search input with debounce
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchQuery = e.target.value.toLowerCase().trim();
            renderNotes();
        }, 250);
    });

    // Filters selection
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.type;
            renderNotes();
        });
    });

    // Clear Bulk Selection
    clearSelectionBtn.addEventListener('click', clearSelection);

    // Bulk Tweet
    bulkTweetBtn.addEventListener('click', () => {
        const selectedList = Array.from(selectedNotes).map(idx => allNotes[idx]);
        openTweetModal(selectedList);
    });

    // Modal close
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    // Textarea input character tracking
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Copy Tweet text
    copyTweetBtn.addEventListener('click', () => {
        tweetTextarea.select();
        navigator.clipboard.writeText(tweetTextarea.value)
            .then(() => showToast('Tweet copied to clipboard!', 'success'))
            .catch(() => showToast('Failed to copy text', 'error'));
    });

    // Share to X
    shareTweetBtn.addEventListener('click', () => {
        const text = encodeURIComponent(tweetTextarea.value);
        const url = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        showToast('Redirected to X (Twitter) Web Intent', 'success');
        closeTweetModal();
    });

    // Hashtags interaction
    hashtagChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const tag = chip.dataset.tag;
            let currentText = tweetTextarea.value;
            
            if (currentText.includes(tag)) {
                // Remove the hashtag and normalize space
                currentText = currentText.replace(new RegExp(`\\s*${tag}`, 'g'), '');
                chip.classList.remove('selected');
            } else {
                // Append hashtag to the end
                const hashtagsEnd = currentText.match(/(#[a-zA-Z0-9_]+\s*)+$/);
                if (hashtagsEnd) {
                    // Append adjacent to existing hashtags
                    currentText = currentText.trim() + ` ${tag}`;
                } else {
                    // Double break and append if no hashtags exist
                    currentText = currentText.trim() + `\n\n${tag}`;
                }
                chip.classList.add('selected');
            }
            tweetTextarea.value = currentText;
            updateCharCounter();
        });
    });
}

// Fetch notes from Flask backend
async function fetchNotes(forceRefresh = false) {
    showLoading(true);
    const url = forceRefresh ? '/api/notes?refresh=true' : '/api/notes';
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }

        allNotes = data.updates || [];
        
        // Show warnings if fetched cached notes due to live failures
        if (data.warning) {
            showToast(data.warning, 'warning');
        } else if (forceRefresh) {
            showToast('Feed successfully updated!', 'success');
        }

        // Format and show last updated timestamp
        const timestamp = new Date(data.last_updated * 1000);
        lastUpdatedText.textContent = `Last fetched: ${timestamp.toLocaleTimeString()}`;
        
        clearSelection();
        renderNotes();
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast(`Failed to load release notes: ${error.message}`, 'error');
        renderEmptyState(true, error.message);
    } finally {
        showLoading(false);
    }
}

// Handle Loading Spinner States
function showLoading(isLoading) {
    if (isLoading) {
        loadingState.style.display = 'flex';
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        
        // Clear old items
        const cards = timelineContainer.querySelectorAll('.note-card, .empty-state');
        cards.forEach(card => card.remove());
    } else {
        loadingState.style.display = 'none';
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
    }
}

// Filter and Render Cards
function renderNotes() {
    // Clear existing notes
    const oldCards = timelineContainer.querySelectorAll('.note-card, .empty-state');
    oldCards.forEach(card => card.remove());

    const filtered = allNotes.filter((note, idx) => {
        // Filter by category type
        const categoryMatch = activeFilter === 'all' || 
            note.type.toLowerCase() === activeFilter.toLowerCase();
            
        // Filter by text search
        const textMatch = !searchQuery || 
            note.plain_text.toLowerCase().includes(searchQuery) ||
            note.type.toLowerCase().includes(searchQuery) ||
            note.date.toLowerCase().includes(searchQuery);
            
        return categoryMatch && textMatch;
    });

    if (filtered.length === 0) {
        renderEmptyState();
        return;
    }

    filtered.forEach(note => {
        // Find original index of the note in the allNotes array
        const originalIndex = allNotes.indexOf(note);
        
        const card = document.createElement('div');
        card.className = `note-card ${selectedNotes.has(originalIndex) ? 'selected' : ''}`;
        card.setAttribute('data-category', note.type);
        card.setAttribute('data-index', originalIndex);
        
        // Format category badge text
        const categoryText = note.type || 'General';
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="category-badge">${categoryText}</span>
                    <span class="date-badge">${note.date}</span>
                </div>
                
                <label class="select-checkbox-container">
                    <input type="checkbox" ${selectedNotes.has(originalIndex) ? 'checked' : ''} onchange="toggleSelectNote(${originalIndex})">
                    <div class="custom-checkbox">
                        <svg viewBox="0 0 24 24">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <span class="select-label">Select</span>
                </label>
            </div>
            <div class="card-content">
                ${note.content_html}
            </div>
            <div class="card-footer">
                <button class="btn btn-sm btn-outline-primary" onclick="copyCardLink('${note.link}')" title="Copy reference link">
                    <i data-lucide="link" size="14"></i>
                    <span>Link</span>
                </button>
                <button class="btn btn-sm btn-outline-primary" onclick="copyCardText(${originalIndex})" title="Copy update text to clipboard">
                    <i data-lucide="copy" size="14"></i>
                    <span>Copy Text</span>
                </button>
                <button class="btn btn-sm btn-primary" onclick="openSingleTweet(${originalIndex})" title="Compose X tweet for this update">
                    <i data-lucide="twitter" size="14"></i>
                    <span>Draft Tweet</span>
                </button>
            </div>
        `;
        
        timelineContainer.appendChild(card);
    });

    // Re-initialize Lucide Icons on new elements
    lucide.createIcons();
}

// Render Empty State
function renderEmptyState(isError = false, errorMessage = '') {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    
    if (isError) {
        empty.innerHTML = `
            <i data-lucide="alert-triangle" class="empty-icon" style="color: var(--color-deprecation)"></i>
            <h3>Unable to Load Updates</h3>
            <p>${errorMessage}</p>
            <button class="btn btn-outline-primary" onclick="fetchNotes(true)">Try Again</button>
        `;
    } else {
        empty.innerHTML = `
            <i data-lucide="search-code" class="empty-icon"></i>
            <h3>No updates found</h3>
            <p>No results match your search query: "${searchQuery}" or filter.</p>
            <button class="btn btn-sm" onclick="clearFilters()">Reset Filters</button>
        `;
    }
    
    timelineContainer.appendChild(empty);
    lucide.createIcons();
}

// Clear search queries & active states
function clearFilters() {
    searchInput.value = '';
    searchQuery = '';
    filterButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.type === 'all') btn.classList.add('active');
    });
    activeFilter = 'all';
    renderNotes();
}

// Copy update details link
function copyCardLink(link) {
    if (!link) {
        showToast('Link not available', 'error');
        return;
    }
    navigator.clipboard.writeText(link)
        .then(() => showToast('Link copied to clipboard!', 'success'))
        .catch(() => showToast('Failed to copy link', 'error'));
}

// Copy update text to clipboard
window.copyCardText = function(index) {
    const note = allNotes[index];
    if (!note || !note.plain_text) {
        showToast('Text not available', 'error');
        return;
    }
    navigator.clipboard.writeText(note.plain_text)
        .then(() => showToast('Update text copied to clipboard!', 'success'))
        .catch(() => showToast('Failed to copy text', 'error'));
};

// Toggle checkbox selector
window.toggleSelectNote = function(index) {
    const card = document.querySelector(`.note-card[data-index="${index}"]`);
    const checkbox = card.querySelector('.select-checkbox-container input');
    
    if (selectedNotes.has(index)) {
        selectedNotes.delete(index);
        card.classList.remove('selected');
        checkbox.checked = false;
    } else {
        selectedNotes.add(index);
        card.classList.add('selected');
        checkbox.checked = true;
    }
    
    updateSelectionBar();
};

// Selection Bar state transitions
function updateSelectionBar() {
    const count = selectedNotes.size;
    selectedCountEl.textContent = count;
    
    if (count > 0) {
        selectionBar.classList.add('active');
    } else {
        selectionBar.classList.remove('active');
    }
}

// Clear checkbox lists
function clearSelection() {
    selectedNotes.clear();
    const checkedBoxes = document.querySelectorAll('.select-checkbox-container input:checked');
    checkedBoxes.forEach(box => {
        box.checked = false;
    });
    
    const selectedCards = document.querySelectorAll('.note-card.selected');
    selectedCards.forEach(card => {
        card.classList.remove('selected');
    });
    
    updateSelectionBar();
}

// Single Card quick-tweet trigger
window.openSingleTweet = function(index) {
    openTweetModal([allNotes[index]]);
};

// Compose Tweet Draft
function openTweetModal(notes) {
    if (!notes || notes.length === 0) return;
    
    let tweetText = '';
    
    // Set active hashtags states in UI
    hashtagChips.forEach(chip => chip.classList.remove('selected'));
    
    if (notes.length === 1) {
        const note = notes[0];
        const categoryEmoji = getCategoryEmoji(note.type);
        const header = `${categoryEmoji} BigQuery Update (${note.date}):\n\n`;
        
        // Truncate the description to fit nicely inside a single tweet
        // X counts urls as 23 characters. Max Tweet is 280.
        // Format: header (approx 35 chars) + snippet + hashtags + spacing + link (23 chars)
        const linkStr = note.link ? `\n\n${note.link}` : '';
        const defaultTags = '\n\n#BigQuery #GoogleCloud';
        
        // Select active hashtags in UI
        highlightHashtagsInUI(['#BigQuery', '#GoogleCloud']);
        
        // Max characters available for snippet: 280 - header.length - defaultTags.length - linkStr (23 for link)
        const reservedLength = header.length + defaultTags.length + (note.link ? 25 : 0); // 25 to be safe
        const maxSnippetLength = 280 - reservedLength;
        
        const snippetText = truncateText(note.plain_text, maxSnippetLength);
        tweetText = `${header}${snippetText}${defaultTags}${linkStr}`;
    } else {
        // Compose bulk tweet
        const header = `📊 Latest #BigQuery updates from Google Cloud:\n\n`;
        let bulletText = '';
        
        highlightHashtagsInUI(['#BigQuery']);
        
        // Determine individual bullet size limits
        const defaultTags = '\n\n#GoogleCloud #GCP';
        const mainLink = notes[0].link ? `\n\nRef: ${notes[0].link}` : '';
        const reservedLength = header.length + defaultTags.length + (notes[0].link ? 30 : 0);
        const maxTotalSnippetLength = 280 - reservedLength;
        const maxPerNoteLength = Math.floor(maxTotalSnippetLength / notes.length) - 5; // buffer for bullets
        
        notes.forEach(note => {
            const emoji = getCategoryEmoji(note.type);
            const cleanText = truncateText(note.plain_text, Math.max(40, maxPerNoteLength));
            bulletText += `• ${emoji} ${cleanText}\n`;
        });
        
        tweetText = `${header}${bulletText.trim()}${defaultTags}${mainLink}`;
    }
    
    tweetTextarea.value = tweetText;
    updateCharCounter();
    tweetModal.classList.add('active');
}

// Highlight hashtag chips that are pre-filled in the textarea
function highlightHashtagsInUI(tags) {
    hashtagChips.forEach(chip => {
        if (tags.includes(chip.dataset.tag)) {
            chip.classList.add('selected');
        }
    });
}

// Close Tweet Composer Modal
function closeTweetModal() {
    tweetModal.classList.remove('active');
}

// Truncate body copy text safely at word boundary
function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    let truncated = text.substring(0, maxLength - 3);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > maxLength * 0.75) {
        truncated = truncated.substring(0, lastSpace);
    }
    return truncated.trim() + '...';
}

// Map categories to emojis
function getCategoryEmoji(type) {
    switch (type.toLowerCase()) {
        case 'feature': return '🚀';
        case 'announcement': return '📢';
        case 'issue': return '⚠️';
        case 'deprecation': return '🛑';
        default: return '⚡';
    }
}

// Calculate Twitter length (where links count as 23 characters)
function getTwitterLength(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    let urlCount = 0;
    const textWithoutUrls = text.replace(urlRegex, () => {
        urlCount++;
        return '';
    });
    return textWithoutUrls.length + (urlCount * 23);
}

// Character limit validator
function updateCharCounter() {
    const text = tweetTextarea.value;
    const currentLength = getTwitterLength(text);
    const remaining = 280 - currentLength;
    
    charCounterText.textContent = remaining;
    
    // Manage class styling for warning thresholds
    charCounterText.className = 'char-count';
    if (remaining < 0) {
        charCounterText.classList.add('danger');
        shareTweetBtn.disabled = true;
    } else if (remaining <= 30) {
        charCounterText.classList.add('warning');
        shareTweetBtn.disabled = false;
    } else {
        shareTweetBtn.disabled = false;
    }
    
    // Draw progress circle
    const percentage = Math.min(100, (currentLength / 280) * 100);
    const offset = ringCircumference - (percentage / 100) * ringCircumference;
    charProgressRing.style.strokeDashoffset = offset;
    
    // Change progress circle color
    if (remaining < 0) {
        charProgressRing.style.stroke = 'var(--color-deprecation)';
    } else if (remaining <= 30) {
        charProgressRing.style.stroke = 'var(--color-issue)';
    } else {
        charProgressRing.style.stroke = 'var(--primary)';
    }
}

// Push toast alerts
function showToast(message, type = 'success') {
    const id = 'toast-' + Date.now();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.id = id;
    
    let icon = 'info';
    if (type === 'success') icon = 'check-circle';
    if (type === 'warning') icon = 'alert-circle';
    if (type === 'error') icon = 'x-circle';
    
    toast.innerHTML = `
        <i data-lucide="${icon}" size="18"></i>
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    lucide.createIcons();
    
    // Fade / slide in
    setTimeout(() => {
        toast.classList.add('active');
    }, 10);
    
    // Autoclose after 4 seconds
    setTimeout(() => {
        toast.classList.remove('active');
        // Wait for slide-out transition
        setTimeout(() => {
            toast.remove();
        }, 350);
    }, 4000);
}

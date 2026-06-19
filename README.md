# BigQuery Release Pulse

A premium, modern web dashboard built with **Python Flask** and **plain vanilla HTML, CSS, and JavaScript** that fetches, parses, categorizes, and displays BigQuery release notes. It also allows drafting formatted tweets for updates and sharing them to X (Twitter).

---

## ✨ Key Features

- **Live Feed Parser**: Automatically retrieves Google Cloud's official BigQuery XML release notes feed and segments daily entries into individual, readable cards.
- **Smart Caching Layer**: Caches parsed results in memory for 10 minutes to minimize network traffic and maximize page speed, with a manual refresh override.
- **Search & Filters**: Instantly query dates, categories, or keywords (e.g. `Gemini`, `autonomous`) right inside the client browser.
- **Glassmorphic Design**: Beautiful UI styling using dark backgrounds, radial gradient glows, category-specific borders, and smooth transitions.
- **X (Twitter) Draft Composer**:
  - Click **Draft Tweet** on any card to pre-fill a tweet with category emojis, dates, and snippets.
  - **Interactive Hashtags**: Quickly append or remove relevant tag chips (`#BigQuery`, `#GoogleCloud`).
  - **X Character Tracker**: Custom SVG progress ring that models X's link counting rules (any URL counts as exactly 23 characters).
  - **Post via Web Intent**: Launches X web intent prepopulated with your message for instant sharing.
  - **Bulk Tweet**: Select multiple updates using checkboxes, and click **Tweet Selection** to combine them.

---

## 📂 Project Structure

```text
bq-releases-notes/
├── app.py                  # Flask server, caching layer & BS4 HTML parser
├── requirements.txt        # Backend dependencies (Flask, requests, bs4)
├── README.md               # Project documentation
├── templates/
│   └── index.html          # Semantic HTML structure & Lucide icons CDN
└── static/
    ├── css/
    │   └── style.css       # Glassmorphism theme, responsiveness & animations
    └── js/
        └── app.js          # State manager, search/filtering & Twitter limits
```

---

## 🚀 How to Run the App Locally

### Prerequisites
- Python 3.10+ installed

### 1. Setup Virtual Environment
In your terminal, navigate to the project directory and run:
```bash
python -m venv venv
```

### 2. Activate Virtual Environment
- **On Windows (PowerShell):**
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```
- **On Windows (Command Prompt):**
  ```cmd
  .\venv\Scripts\activate.bat
  ```
- **On macOS/Linux:**
  ```bash
  source venv/bin/activate
  ```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Start the Flask Server
```bash
python app.py
```

### 5. View in Web Browser
Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🌐 GitHub Repository
This project is version controlled and hosted on GitHub at:
**[Purva-event-talks-app on GitHub](https://github.com/Purvad07/Purva-event-talks-app)**

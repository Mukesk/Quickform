# Quickform - Intelligent Google Forms Autofill

**Quickform** is a powerful Chrome extension designed to automate the tedious process of filling out repetitive Google Forms. Unlike standard autofillers, Quickform uses intelligent field detection and an adaptive learning system to fill forms accurately, even when field names vary slightly.

## 🚀 Key Features

### 1. Intelligent Auto-Fill
- **Smart Detection:** Automatically identifies form fields like Name, Email, Phone, Address, Roll Number, etc.
- **Fuzzy Matching:** Uses advanced fuzzy logic to match your profile data to form fields (e.g., matching "Full Name" to "Name" or "Student Name").
- **One-Click Fill:** A floating action button (FAB) appears on every Google Form, allowing you to fill all known fields instantly.

### 2. Adaptive Learning Mode 🧠
- **Learns As You Type:** If the extension encounters a new field it doesn't know, it watches what you type.
- **Auto-Mapping:** Once you submit the form, it remembers the mapping (e.g., if you type your "department" into a field labeled "Branch", it learns that "Branch" = "department").
- **Zero Config:** No need to manually set up complex rules. Just fill forms naturally, and it gets smarter.

### 3. Multiple Profiles
- **Profile Management:** Create and switch between multiple personas (e.g., "Personal", "Work", "University").
- **Secure Storage:** All profile data is stored locally on your device using Chrome's secure storage API. Nothing is ever sent to an external server.

### 4. Privacy First 🔒
- **Local Only:** No data leaves your browser.
- **No Tracking:** We do not track your browsing history or form data.
- **Open Source:** The code is transparent and auditable.

## 🛠 Installation

1.  Clone this repository:
    ```bash
    git clone https://github.com/mukeshkanna/Quickform.git
    ```
2.  Open Chrome and navigate to `chrome://extensions`.
3.  Enable **Developer Mode** (toggle in the top right).
4.  Click **Load unpacked**.
5.  Select the `Quickform` directory.

## 💡 How to Use

1.  **Create a Profile:**
    - Click the extension icon in the toolbar.
    - Go to **Options** (or click "Open Extension Popup").
    - Fill in your details (Name, Email, Roll No, etc.) and save.

2.  **Fill a Form:**
    - Open any Google Form.
    - Look for the **"Auto-Fill" button** in the bottom-right corner.
    - Click it! watch the fields get populated instantly.

3.  **Train the AI:**
    - If a field isn't filled automatically, fill it manually.
    - The extension will silently "learn" this new field matching for next time.

## 🔧 Troubleshooting

-   **Button not appearing?** Refresh the page. The extension needs to inject its script into the page DOM.
-   **Wrong field filled?** The fuzzy matcher might be too aggressive. You can clear bad mappings in the Options page (or by reinstalling for a clean slate).
-   **"Context Invalidated" Error?** This happens if the extension was updated while a tab was open. Just refresh the page.

## 📂 Project Structure

-   `manifest.json`: Extension configuration (Permissions, V3 Manifest).
-   `content/`: Scripts that run on the web page (Detector, UI Injector).
-   `background/`: Core logic (Matcher, Learner, Storage) running in the background.
-   `popup/`: The user interface for profile management.

---

**Developed with ❤️ for efficiency.**

import time
import requests
from flask import Flask, jsonify, render_template, request
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup

app = Flask(__name__)

CACHE = {
    'data': None,
    'last_updated': 0
}
CACHE_DURATION_SECS = 600  # 10 minutes
FEED_URL = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'

def parse_content_to_updates(content_html, date, entry_link):
    if not content_html:
        return []
    
    soup = BeautifulSoup(content_html, 'html.parser')
    updates = []
    
    # Find all h3 tags
    h3s = soup.find_all('h3')
    
    if not h3s:
        # If there are no h3 tags, treat the entire content as one update of type "General"
        plain_text = soup.get_text().strip()
        updates.append({
            'date': date,
            'type': 'General',
            'content_html': str(soup),
            'plain_text': plain_text,
            'link': entry_link
        })
        return updates
        
    for i, h3 in enumerate(h3s):
        update_type = h3.get_text().strip()
        
        # Collect all sibling elements until the next h3
        sibling_html = []
        sibling_text = []
        
        curr = h3.next_sibling
        while curr and curr.name != 'h3':
            if curr.name:  # it's an HTML Element
                # Set target="_blank" for links
                for a in curr.find_all('a'):
                    a['target'] = '_blank'
                    a['rel'] = 'noopener noreferrer'
                sibling_html.append(str(curr))
                sibling_text.append(curr.get_text())
            elif isinstance(curr, str) and curr.strip():  # it's raw text
                sibling_html.append(curr)
                sibling_text.append(curr.strip())
            curr = curr.next_sibling
            
        update_html = "".join(sibling_html).strip()
        # Join text elements and normalize whitespace
        update_text = " ".join(sibling_text).strip()
        update_text = " ".join(update_text.split())
        
        updates.append({
            'date': date,
            'type': update_type,
            'content_html': update_html,
            'plain_text': update_text,
            'link': entry_link
        })
        
    return updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        root = ET.fromstring(response.content)
        
        # Atom Namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = root.findall('atom:entry', ns)
        all_updates = []
        
        for entry in entries:
            title_el = entry.find('atom:title', ns)
            date_str = title_el.text if title_el is not None else "Unknown Date"
            
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            if link_el is None:
                link_el = entry.find("atom:link", ns)
            entry_link = link_el.attrib.get('href', '') if link_el is not None else ''
            
            content_el = entry.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ""
            
            # Parse the content html into individual updates
            updates = parse_content_to_updates(content_html, date_str, entry_link)
            all_updates.extend(updates)
            
        return {
            'success': True,
            'updates': all_updates,
            'fetched_at': time.time()
        }
    except Exception as e:
        return {
            'success': False,
            'error': str(e)
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or not CACHE['data'] or (now - CACHE['last_updated'] > CACHE_DURATION_SECS):
        result = fetch_and_parse_feed()
        if result['success']:
            CACHE['data'] = result['updates']
            CACHE['last_updated'] = result['fetched_at']
        else:
            if CACHE['data']:
                return jsonify({
                    'updates': CACHE['data'],
                    'last_updated': CACHE['last_updated'],
                    'warning': f"Failed to refresh feed: {result['error']}. Serving cached data."
                })
            else:
                return jsonify({'error': f"Failed to fetch feed: {result['error']}"}), 500
                
    return jsonify({
        'updates': CACHE['data'],
        'last_updated': CACHE['last_updated']
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)

from flask import Flask, request, jsonify, send_from_directory
import ahocorasick
from symspellpy import SymSpell, Verbosity
import re
import pkg_resources
import os
import math
import collections
from typing import List, Dict, Tuple

app = Flask(__name__, static_folder='../frontend', static_url_path='')

# ==================== ADVANCED ALGORITHMS ====================

# 1) KMP (Knuth-Morris-Pratt) Algorithm for efficient pattern matching
class KMPMatcher:
    @staticmethod
    def compute_lps(pattern):
        """Compute Longest Proper Prefix which is also Suffix (LPS) array"""
        m = len(pattern)
        lps = [0] * m
        length = 0
        i = 1
        while i < m:
            if pattern[i] == pattern[length]:
                length += 1
                lps[i] = length
                i += 1
            else:
                if length != 0:
                    length = lps[length - 1]
                else:
                    lps[i] = 0
                    i += 1
        return lps

    @staticmethod
    def search(text, pattern):
        """Find all occurrences of pattern in text using KMP"""
        if not pattern or not text:
            return []
        
        n, m = len(text), len(pattern)
        lps = KMPMatcher.compute_lps(pattern)
        matches = []
        i = j = 0
        
        while i < n:
            if text[i] == pattern[j]:
                i += 1
                j += 1
            
            if j == m:
                matches.append(i - j)
                j = lps[j - 1]
            elif i < n and text[i] != pattern[j]:
                if j != 0:
                    j = lps[j - 1]
                else:
                    i += 1
        return matches

# 2) Rabin-Karp Algorithm for multi-pattern matching with hashing
class RabinKarp:
    BASE = 256
    PRIME = 101
    
    @staticmethod
    def search_patterns(text, patterns):
        """Find all patterns in text using rolling hash"""
        results = {}
        if not text or not patterns:
            return results
        
        text_len = len(text)
        for pattern in patterns:
            pattern_len = len(pattern)
            if pattern_len > text_len:
                continue
            
            pattern_hash = 0
            text_hash = 0
            pow_val = 1
            
            for i in range(pattern_len - 1):
                pow_val = (pow_val * RabinKarp.BASE) % RabinKarp.PRIME
            
            for i in range(pattern_len):
                pattern_hash = (RabinKarp.BASE * pattern_hash + ord(pattern[i])) % RabinKarp.PRIME
                text_hash = (RabinKarp.BASE * text_hash + ord(text[i])) % RabinKarp.PRIME
            
            matches = []
            for i in range(text_len - pattern_len + 1):
                if pattern_hash == text_hash:
                    if text[i:i + pattern_len] == pattern:
                        matches.append(i)
                
                if i < text_len - pattern_len:
                    text_hash = (RabinKarp.BASE * (text_hash - ord(text[i]) * pow_val) + ord(text[i + pattern_len])) % RabinKarp.PRIME
                    if text_hash < 0:
                        text_hash += RabinKarp.PRIME
            
            if matches:
                results[pattern] = matches
        return results

# 3) Entropy Analysis - detect obfuscated/random spam
class EntropyAnalyzer:
    @staticmethod
    def calculate_entropy(text):
        """Calculate Shannon entropy of text (0=low entropy, high=random/obfuscated)"""
        if not text:
            return 0
        
        frequency = collections.Counter(text)
        entropy = 0
        text_len = len(text)
        
        for count in frequency.values():
            probability = count / text_len
            entropy -= probability * math.log2(probability)
        
        return entropy
    
    @staticmethod
    def detect_obfuscation(text):
        """Detect obfuscation patterns"""
        entropy = EntropyAnalyzer.calculate_entropy(text)
        
        # High entropy + special chars = likely obfuscated
        special_char_ratio = sum(1 for c in text if not c.isalnum() and c != ' ') / len(text) if text else 0
        
        obfuscation_score = 0
        if entropy > 5.0:  # High randomness
            obfuscation_score += 30
        if special_char_ratio > 0.3:  # Many special chars
            obfuscation_score += 20
        
        return {
            'entropy': entropy,
            'special_char_ratio': special_char_ratio,
            'obfuscation_score': obfuscation_score
        }

# 4) Linguistic Feature Analysis
class LinguisticAnalyzer:
    @staticmethod
    def analyze_text(text):
        """Analyze linguistic features"""
        if not text:
            return {}
        
        text_lower = text.lower()
        
        # Caps lock analysis
        caps = sum(1 for c in text if c.isupper())
        caps_ratio = caps / len(text) if text else 0
        
        # Repeated characters
        repeated_chars = sum(1 for i in range(len(text)-1) if text[i] == text[i+1])
        repeated_ratio = repeated_chars / len(text) if text else 0
        
        # Punctuation density
        punctuation = sum(1 for c in text if c in '!?.,:;-')
        punctuation_ratio = punctuation / len(text) if text else 0
        
        # Digit ratio
        digits = sum(1 for c in text if c.isdigit())
        digit_ratio = digits / len(text) if text else 0
        
        # URL detection
        urls = len(re.findall(r'http[s]?://\S+|www\.\S+', text_lower))
        
        # Email detection
        emails = len(re.findall(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', text))
        
        # Phone number detection
        phones = len(re.findall(r'\b(?:\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b', text))
        
        # Word count
        words = len(text_lower.split())
        # Average word length
        avg_word_length = sum(len(w) for w in text_lower.split()) / words if words > 0 else 0
        
        # Unique words
        unique_words = len(set(text_lower.split()))
        
        # Repetitive score
        if words > 0:
            repetitive_score = 100 * (1 - unique_words / words)
        else:
            repetitive_score = 0
        
        spam_indicators = 0
        if caps_ratio > 0.3:
            spam_indicators += 1
        if punctuation_ratio > 0.2:
            spam_indicators += 1
        if urls > 0:
            spam_indicators += 1
        if emails > 0:
            spam_indicators += 1
        if phones > 0:
            spam_indicators += 1
        if repetitive_score > 30:
            spam_indicators += 1
        
        return {
            'caps_ratio': caps_ratio,
            'repeated_char_ratio': repeated_ratio,
            'punctuation_ratio': punctuation_ratio,
            'digit_ratio': digit_ratio,
            'urls': urls,
            'emails': emails,
            'phones': phones,
            'words': words,
            'avg_word_length': avg_word_length,
            'unique_words': unique_words,
            'repetitive_score': repetitive_score,
            'spam_indicators': spam_indicators
        }

# ==================== PATTERN MATCHING ====================

# Load exact spam patterns into Aho-Corasick
A = ahocorasick.Automaton()
spam_file = os.path.join(os.path.dirname(__file__), 'spamlist.txt')
if not os.path.exists(spam_file):
    raise RuntimeError("spamlist.txt not found in backend/ directory")

spam_patterns = []
with open(spam_file, encoding='utf8') as f:
    for i, line in enumerate(f):
        parts = line.strip().split(',')
        if not parts or not parts[0].strip():
            continue
        token = parts[0].strip().lower()
        weight = float(parts[1]) if len(parts) > 1 else 1.0
        A.add_word(token, (token, weight))
        spam_patterns.append(token)
A.make_automaton()

# Setup SymSpell for fuzzy suggestions
max_edit_distance = 2
sym = SymSpell(max_dictionary_edit_distance=max_edit_distance, prefix_length=7)
try:
    dictionary_path = pkg_resources.resource_filename("symspellpy", "frequency_dictionary_en_82_765.txt")
    sym.load_dictionary(dictionary_path, term_index=0, count_index=1)
except Exception as e:
    print("Warning: could not load symspell frequency dictionary automatically. Spell suggestions may be limited.", e)

# ==================== TEXT NORMALIZATION ====================

# Enhanced normalizer for leet and obfuscation
LEET_MAP = str.maketrans("4301$5@8", "aeoilsab")  # extended examples
UNICODE_MAP = {
    '𝒶': 'a', '𝒷': 'b', '𝒸': 'c', '𝒹': 'd', '𝒾': 'i', '𝓁': 'l', '𝓈': 's',
    '𝓉': 't', '𝓊': 'u', '𝓋': 'v', '𝓌': 'w', '𝓏': 'z', '𝐚': 'a', '𝐛': 'b'
}

def normalize(text):
    """Normalize text: leet speak, unicode, etc."""
    t = text.lower()
    
    # Unicode character normalization
    for unicode_char, ascii_char in UNICODE_MAP.items():
        t = t.replace(unicode_char, ascii_char)
    
    # Leet speak translation
    t = t.translate(LEET_MAP)
    
    # Remove zero-width characters
    t = re.sub(r'[\u200B\u200C\u200D\uFEFF]', '', t)
    
    # Collapse repeated punctuation
    t = re.sub(r'([!?.])\1+', r'\1', t)
    
    # Remove excessive dashes/underscores/dots
    t = re.sub(r'[_\-\.]{2,}', '', t)
    
    return t

def find_matches(text):
    """Find spam patterns using multiple advanced algorithms"""
    norm_text = normalize(text)
    results = []
    
    # ===== 1) Aho-Corasick: Exact multi-pattern matching =====
    for end_idx, (token, weight) in A.iter(norm_text):
        start = end_idx - len(token) + 1
        results.append({
            'type': 'exact',
            'token': token,
            'matched_text': text[start:end_idx+1],
            'start': start,
            'end': end_idx+1,
            'weight': weight,
            'algorithm': 'Aho-Corasick'
        })
    
    # ===== 2) KMP: Single pattern matching for variants =====
    kmp_variants = ['spam', 'free money', 'click here', 'buy now', 'urgent', 'limited time']
    for variant in kmp_variants:
        matches = KMPMatcher.search(norm_text, variant)
        for match_idx in matches:
            if not any(r['start'] <= match_idx < r['end'] for r in results):
                results.append({
                    'type': 'kmp_variant',
                    'token': variant,
                    'matched_text': text[match_idx:match_idx+len(variant)],
                    'start': match_idx,
                    'end': match_idx + len(variant),
                    'weight': 0.5,
                    'algorithm': 'KMP'
                })
    
    # ===== 3) Rabin-Karp: Multi-pattern hashing =====
    rk_patterns = spam_patterns[:10] if spam_patterns else []  # Use first 10 patterns
    rk_results = RabinKarp.search_patterns(norm_text, rk_patterns)
    for pattern, positions in rk_results.items():
        for pos in positions:
            if not any(r['start'] == pos and r['end'] == pos + len(pattern) for r in results):
                results.append({
                    'type': 'rabin_karp',
                    'token': pattern,
                    'matched_text': text[pos:pos+len(pattern)],
                    'start': pos,
                    'end': pos + len(pattern),
                    'weight': 0.7,
                    'algorithm': 'Rabin-Karp'
                })
    
    # ===== 4) Fuzzy matching via SymSpell =====
    for m in re.finditer(r'\w+', norm_text):
        word = m.group(0)
        # Skip if already matched exactly
        if any(r['start'] <= m.start() < r['end'] for r in results):
            continue
        
        try:
            suggestions = sym.lookup(word, Verbosity.CLOSEST, max_edit_distance)
            if suggestions and suggestions[0].distance <= 1 and suggestions[0].distance > 0:
                results.append({
                    'type': 'fuzzy',
                    'token': suggestions[0].term,
                    'matched_text': text[m.start():m.end()],
                    'suggestion': suggestions[0].term,
                    'distance': suggestions[0].distance,
                    'start': m.start(),
                    'end': m.end(),
                    'weight': 0.6,
                    'algorithm': 'SymSpell'
                })
        except Exception:
            pass
    
    # Remove duplicate/overlapping matches
    results = sorted(results, key=lambda x: (x['start'], -x['weight']))
    unique_results = []
    for r in results:
        if not any(ur['start'] == r['start'] and ur['end'] == r['end'] for ur in unique_results):
            unique_results.append(r)
    
    return unique_results

def compute_advanced_score(text, matches):
    """Compute advanced spam score using multiple techniques"""
    score = 0
    analysis = {}
    
    # 1) Basic match score
    match_score = sum(m['weight'] for m in matches)
    score += match_score * 20
    analysis['match_score'] = match_score
    
    # 2) Linguistic analysis
    linguistic = LinguisticAnalyzer.analyze_text(text)
    spam_indicators = linguistic.get('spam_indicators', 0)
    score += spam_indicators * 10
    analysis['linguistic'] = linguistic
    
    # 3) Entropy analysis (obfuscation detection)
    entropy_data = EntropyAnalyzer.detect_obfuscation(text)
    score += entropy_data['obfuscation_score']
    analysis['entropy'] = entropy_data
    
    # 4) Text length anomaly
    words = linguistic.get('words', 0)
    if words > 100:
        score += 5  # Long messages might be spam
    analysis['word_count'] = words
    
    # Normalize score to 0-100
    score = min(100, max(0, score))
    
    return score, analysis

@app.route('/api/check', methods=['POST'])
def check():
    """Advanced spam detection endpoint"""
    data = request.json or {}
    text = data.get('text', '')
    
    if not text:
        return jsonify({
            'matches': [],
            'score': 0,
            'analysis': {},
            'message': 'No text provided'
        })
    
    matches = find_matches(text)
    score, analysis = compute_advanced_score(text, matches)
    
    return jsonify({
        'matches': matches,
        'score': score,
        'analysis': analysis,
        'algorithms_used': ['Aho-Corasick', 'KMP', 'Rabin-Karp', 'SymSpell', 'Linguistic', 'Entropy']
    })

# ==================== STATS & INFO ENDPOINTS ====================

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get detector statistics"""
    return jsonify({
        'total_patterns': len(spam_patterns),
        'algorithms': {
            'aho_corasick': 'Multi-pattern exact matching',
            'kmp': 'Knuth-Morris-Pratt single pattern',
            'rabin_karp': 'Rolling hash multi-pattern',
            'symspell': 'Fuzzy spell checking',
            'entropy': 'Obfuscation detection',
            'linguistic': 'Text feature analysis'
        },
        'max_edit_distance': max_edit_distance
    })

@app.route('/api/analyze', methods=['POST'])
def analyze():
    """Detailed analysis without just checking for spam"""
    data = request.json or {}
    text = data.get('text', '')
    
    if not text:
        return jsonify({'error': 'No text provided'}, 400)
    
    linguistic = LinguisticAnalyzer.analyze_text(text)
    entropy = EntropyAnalyzer.detect_obfuscation(text)
    matches = find_matches(text)
    
    return jsonify({
        'text_length': len(text),
        'linguistic_features': linguistic,
        'entropy_analysis': entropy,
        'matches_found': len(matches),
        'detailed_matches': matches
    })

# Serve frontend
@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5000)

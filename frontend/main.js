// DOM Elements
const inputEl = document.getElementById('input');
const checkBtn = document.getElementById('check');
const clearBtn = document.getElementById('clear');
const copyBtn = document.getElementById('copy-result');
const downloadBtn = document.getElementById('download');
const darkModeToggle = document.getElementById('darkModeToggle');
const outEl = document.getElementById('out');
const scoreEl = document.getElementById('score');
const countEl = document.getElementById('count');
const lengthEl = document.getElementById('length');
const trustEl = document.getElementById('trust');
const matchesContainer = document.getElementById('matchesContainer');
const matchesList = document.getElementById('matchesList');

// Store last analysis
let lastAnalysis = null;

// Initialize dark mode from localStorage
const isDarkMode = localStorage.getItem('darkMode') === 'true';
if (isDarkMode) {
  document.body.classList.add('dark-mode');
}

// Dark mode toggle
darkModeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
});

// Clear button
clearBtn.addEventListener('click', () => {
  inputEl.value = '';
  outEl.textContent = 'No analysis yet. Enter text and click "Check Message".';
  matchesContainer.style.display = 'none';
  scoreEl.textContent = '0';
  countEl.textContent = '0';
  lengthEl.textContent = '0';
  document.getElementById('scoreBar').style.width = '0%';
  document.getElementById('countBar').style.width = '0%';
  document.getElementById('riskBar').style.width = '0%';
  document.getElementById('riskBadge').textContent = 'CLEAN';
  document.getElementById('riskBadge').className = 'risk-badge clean';
  document.getElementById('gaugeNeedle').style.transform = 'rotate(0deg)';
  document.getElementById('riskDescription').textContent = 'No analysis yet';
  document.getElementById('algorithmBreakdown').innerHTML = '<div style="text-align: center; color: #999; padding: 20px; font-size: 13px;">Run a check to see algorithm results</div>';
  inputEl.focus();
  lastAnalysis = null;
});

// Real-time character count
inputEl.addEventListener('input', () => {
  lengthEl.textContent = inputEl.value.length;
});

// Main check function
checkBtn.addEventListener('click', checkSpam);
inputEl.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    checkSpam();
  }
});

async function checkSpam() {
  const text = inputEl.value.trim();
  
  if (!text) {
    showToast('Please enter some text to check', 'warning');
    return;
  }

  checkBtn.disabled = true;
  checkBtn.textContent = '⏳ Analyzing...';

  try {
    const res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    lastAnalysis = data;

    // Update stats
    const spamScore = Math.min(100, data.score);
    const riskLevel = calculateRiskLevel(spamScore);
    
    scoreEl.textContent = spamScore.toFixed(1);
    countEl.textContent = data.matches.length;
    lengthEl.textContent = text.length;

    // Update progress bars
    updateProgressBars(spamScore, data.matches.length);

    // Update risk display
    updateRiskDisplay(spamScore, riskLevel);

    // Update algorithm breakdown
    updateAlgorithmBreakdown(data.matches);

    // Highlight matches
    highlightMatches(text, data.matches);

    // Show matches list
    if (data.matches.length > 0) {
      displayMatchesList(data.matches);
      matchesContainer.style.display = 'block';
      showToast(`Found ${data.matches.length} issue(s)`, 'warning');
    } else {
      matchesContainer.style.display = 'none';
      showToast('Message looks clean!', 'success');
    }

    // Show advanced analysis info
    if (data.analysis) {
      displayAdvancedAnalysis(data);
      generateHealthMetrics(text, data.analysis);
      generateWordFrequency(text);
      generatePatternAnalysis(text, data.analysis);
      generateSuggestions(text, data.matches, data.analysis);
    }

  } catch (error) {
    console.error('Error:', error);
    showToast('Error checking message: ' + error.message, 'error');
    outEl.textContent = 'Error: ' + error.message;
  } finally {
    checkBtn.disabled = false;
    checkBtn.textContent = '✓ Check Message';
  }
}

function calculateRiskLevel(score) {
  if (score < 20) return 'CLEAN';
  if (score < 50) return 'CAUTION';
  if (score < 75) return 'SUSPICIOUS';
  return 'CRITICAL';
}

function updateProgressBars(spamScore, matchCount) {
  // Score bar
  document.getElementById('scoreBar').style.width = spamScore + '%';
  
  // Count bar (normalize to 0-100)
  const countPercent = Math.min(100, matchCount * 10);
  document.getElementById('countBar').style.width = countPercent + '%';
  
  // Risk bar (inverse of trust)
  document.getElementById('riskBar').style.width = spamScore + '%';
}

function updateRiskDisplay(spamScore, riskLevel) {
  const riskBadge = document.getElementById('riskBadge');
  const gaugeNeedle = document.getElementById('gaugeNeedle');
  const riskDesc = document.getElementById('riskDescription');
  
  // Update risk badge
  riskBadge.textContent = riskLevel;
  riskBadge.className = 'risk-badge ' + riskLevel.toLowerCase();
  
  // Update gauge needle (0-270 degrees)
  const rotation = (spamScore / 100) * 270;
  gaugeNeedle.style.transform = `rotate(${rotation}deg)`;
  
  // Update description
  const descriptions = {
    'CLEAN': '✓ This message appears safe',
    'CAUTION': '⚠️ Some suspicious elements detected',
    'SUSPICIOUS': '⚠️ Multiple warnings detected',
    'CRITICAL': '🚨 High spam probability'
  };
  riskDesc.textContent = descriptions[riskLevel] || 'Analyzing...';
}

function updateAlgorithmBreakdown(matches) {
  const breakdown = document.getElementById('algorithmBreakdown');
  const algorithmCounts = {};
  
  matches.forEach(match => {
    const algo = match.algorithm || 'Unknown';
    algorithmCounts[algo] = (algorithmCounts[algo] || 0) + 1;
  });
  
  breakdown.innerHTML = '';
  
  const allAlgorithms = ['Aho-Corasick', 'KMP', 'Rabin-Karp', 'SymSpell', 'Linguistic', 'Entropy'];
  
  allAlgorithms.forEach(algo => {
    const count = algorithmCounts[algo] || 0;
    const found = count > 0;
    
    const item = document.createElement('div');
    item.className = `algorithm-item ${found ? 'found' : 'notfound'}`;
    item.innerHTML = `
      <span class="algorithm-name">${found ? '✓' : '○'} ${algo}</span>
      <span class="algorithm-count">${count} match${count !== 1 ? 'es' : ''}</span>
    `;
    breakdown.appendChild(item);
  });
}

function highlightMatches(text, matches) {
  let html = '';
  let last = 0;
  const sorted = matches.sort((a, b) => a.start - b.start);

  for (const match of sorted) {
    // Add text before match
    html += escapeHtml(text.slice(last, match.start));

    // Add highlighted match
    const flagClass = getFlagClass(match.type);
    const title = getTooltip(match);
    html += `<span class="flag ${flagClass}" title="${escapeHtml(title)}">${escapeHtml(text.slice(match.start, match.end))}</span>`;

    last = match.end;
  }

  // Add remaining text
  html += escapeHtml(text.slice(last));

  outEl.innerHTML = html || 'No matches found.';
}

function getFlagClass(type) {
  switch (type) {
    case 'exact': return 'flag-exact';
    case 'fuzzy': return 'flag-fuzzy';
    case 'custom': return 'flag-custom';
    default: return 'flag-exact';
  }
}

function getTooltip(match) {
  let parts = [match.type.toUpperCase()];
  if (match.token) parts.push('Token: ' + match.token);
  if (match.suggestion) parts.push('Suggestion: ' + match.suggestion);
  if (match.weight) parts.push('Weight: ' + match.weight.toFixed(2));
  return parts.join(' | ');
}

function displayMatchesList(matches) {
  matchesList.innerHTML = '';

  matches.forEach((match, idx) => {
    const matchItem = document.createElement('div');
    matchItem.className = `match-item ${match.type}`;
    
    const left = document.createElement('div');
    left.innerHTML = `
      <span class="match-token">"${escapeHtml(match.matched_text || 'N/A')}"</span>
      ${match.token ? ` → <em>${escapeHtml(match.token)}</em>` : ''}
      ${match.suggestion ? ` (suggested: <strong>${escapeHtml(match.suggestion)}</strong>)` : ''}
      <br><small style="opacity: 0.7;">Algorithm: ${escapeHtml(match.algorithm || 'Unknown')}</small>
    `;

    const right = document.createElement('span');
    right.className = 'match-type';
    right.textContent = match.type + (match.weight ? ` (${match.weight.toFixed(2)})` : '');

    matchItem.appendChild(left);
    matchItem.appendChild(right);
    matchesList.appendChild(matchItem);
  });
}

function displayAdvancedAnalysis(data) {
  const analysis = data.analysis || {};
  const linguistic = analysis.linguistic || {};
  const entropy = analysis.entropy || {};
  
  // Find or create analysis panel
  let analysisPanel = document.getElementById('analysisPanel');
  if (!analysisPanel) {
    analysisPanel = document.createElement('div');
    analysisPanel.id = 'analysisPanel';
    analysisPanel.style.cssText = 'margin-top: 25px; padding: 20px; background: rgba(99, 102, 241, 0.1); border-radius: 12px; border-left: 4px solid var(--primary);';
    document.querySelector('.result-section').appendChild(analysisPanel);
  }
  
  let html = '<div class="result-title">🔬 Advanced Analysis:</div>';
  
  // Linguistic Analysis
  html += '<div style="margin-bottom: 15px;"><strong>📊 Linguistic Features:</strong><ul style="margin-top: 8px; margin-left: 20px;">';
  if (linguistic.words) html += `<li>Words: ${linguistic.words}</li>`;
  if (linguistic.urls) html += `<li style="color: var(--danger);">⚠️ URLs: ${linguistic.urls}</li>`;
  if (linguistic.emails) html += `<li style="color: var(--danger);">⚠️ Emails: ${linguistic.emails}</li>`;
  if (linguistic.phones) html += `<li style="color: var(--danger);">⚠️ Phones: ${linguistic.phones}</li>`;
  if (linguistic.caps_ratio !== undefined) html += `<li>Caps Lock: ${(linguistic.caps_ratio * 100).toFixed(1)}%</li>`;
  if (linguistic.punctuation_ratio !== undefined) html += `<li>Punctuation: ${(linguistic.punctuation_ratio * 100).toFixed(1)}%</li>`;
  if (linguistic.repetitive_score !== undefined) html += `<li>Repetitive Score: ${linguistic.repetitive_score.toFixed(1)}%</li>`;
  html += '</ul></div>';
  
  // Entropy Analysis
  html += '<div style="margin-bottom: 15px;"><strong>🔐 Entropy Analysis (Obfuscation Detection):</strong><ul style="margin-top: 8px; margin-left: 20px;">';
  if (entropy.entropy !== undefined) html += `<li>Entropy: ${entropy.entropy.toFixed(2)} (higher = more random)</li>`;
  if (entropy.special_char_ratio !== undefined) html += `<li>Special Char Ratio: ${(entropy.special_char_ratio * 100).toFixed(1)}%</li>`;
  if (entropy.obfuscation_score !== undefined) {
    const obsColor = entropy.obfuscation_score > 30 ? 'var(--danger)' : 'var(--warning)';
    html += `<li style="color: ${obsColor};">Obfuscation Score: ${entropy.obfuscation_score}</li>`;
  }
  html += '</ul></div>';
  
  // Algorithms Used
  if (data.algorithms_used) {
    html += '<div><strong>⚙️ Algorithms Used:</strong><br>';
    data.algorithms_used.forEach(algo => {
      html += `<span style="display: inline-block; background: rgba(99, 102, 241, 0.2); padding: 4px 8px; border-radius: 4px; margin: 4px 4px 4px 0; font-size: 12px;">${escapeHtml(algo)}</span>`;
    });
    html += '</div>';
  }
  
  analysisPanel.innerHTML = html;
}


// Copy result button
copyBtn.addEventListener('click', () => {
  const text = outEl.innerText;
  navigator.clipboard.writeText(text).then(() => {
    showToast('Result copied to clipboard!', 'success');
  }).catch(err => {
    showToast('Failed to copy', 'error');
  });
});

// Download result as text
downloadBtn.addEventListener('click', () => {
  const timestamp = new Date().toLocaleString();
  const analysis = lastAnalysis?.analysis || {};
  const linguistic = analysis.linguistic || {};
  const entropy = analysis.entropy || {};
  
  let content = `SPAM DETECTION REPORT
Generated: ${timestamp}

MESSAGE CHECKED:
${inputEl.value}

QUICK STATISTICS:
- Spam Score: ${scoreEl.textContent}
- Total Matches: ${countEl.textContent}
- Message Length: ${lengthEl.textContent} characters
- Trust Level: ${trustEl.textContent}

ANALYSIS RESULT:
${outEl.innerText}

ADVANCED ANALYSIS:
Linguistic Features:
- Words: ${linguistic.words || 'N/A'}
- URLs Detected: ${linguistic.urls || 0}
- Emails Detected: ${linguistic.emails || 0}
- Phone Numbers: ${linguistic.phones || 0}
- Caps Lock Ratio: ${linguistic.caps_ratio ? (linguistic.caps_ratio * 100).toFixed(1) : 'N/A'}%
- Punctuation Ratio: ${linguistic.punctuation_ratio ? (linguistic.punctuation_ratio * 100).toFixed(1) : 'N/A'}%
- Repetitive Score: ${linguistic.repetitive_score ? linguistic.repetitive_score.toFixed(1) : 'N/A'}%
- Spam Indicators: ${linguistic.spam_indicators || 'N/A'}

Entropy & Obfuscation Analysis:
- Shannon Entropy: ${entropy.entropy ? entropy.entropy.toFixed(2) : 'N/A'} (0=low, higher=more random)
- Special Character Ratio: ${entropy.special_char_ratio ? (entropy.special_char_ratio * 100).toFixed(1) : 'N/A'}%
- Obfuscation Score: ${entropy.obfuscation_score || 'N/A'}

Algorithms Used:
${lastAnalysis?.algorithms_used?.join(', ') || 'N/A'}

DETECTED MATCHES:
`;

  if (lastAnalysis?.matches?.length > 0) {
    lastAnalysis.matches.forEach((match, idx) => {
      content += `\n${idx + 1}. "${match.matched_text}" 
   Type: ${match.type}
   Algorithm: ${match.algorithm}
   Token: ${match.token || 'N/A'}
   Weight: ${match.weight?.toFixed(2) || 'N/A'}`;
    });
  } else {
    content += '\nNo matches found.';
  }

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `spam-report-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  
  showToast('Report downloaded!', 'success');
});

function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.background = getToastColor(type);
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function getToastColor(type) {
  const colors = {
    'success': '#10b981',
    'warning': '#f59e0b',
    'error': '#ef4444',
    'info': '#3b82f6'
  };
  return colors[type] || colors.info;
}

// Initialize length on page load
lengthEl.textContent = inputEl.value.length;

// Collapsible sections
function toggleCollapsible(header) {
  const content = header.nextElementSibling;
  const chevron = header.querySelector('.chevron');
  
  content.classList.toggle('active');
  chevron.classList.toggle('active');
}

// Generate Smart Suggestions
function generateSuggestions(text, matches, analysis) {
  const suggestionsPanel = document.getElementById('suggestionsPanel');
  const suggestionsContainer = document.getElementById('suggestionsContainer');
  
  if (!matches || matches.length === 0) {
    suggestionsPanel.style.display = 'none';
    return;
  }

  suggestionsPanel.style.display = 'block';
  suggestionsContainer.innerHTML = '';

  // Suggestion 1: Remove spam words
  if (matches.length > 0) {
    let removableMatches = matches.filter(m => m.type === 'exact' || m.type === 'kmp_variant');
    if (removableMatches.length > 0) {
      let cleaned = text;
      removableMatches.sort((a, b) => b.start - a.start).forEach(m => {
        cleaned = cleaned.substring(0, m.start) + cleaned.substring(m.end);
      });

      const suggestion = document.createElement('div');
      suggestion.className = 'suggestion-card';
      suggestion.innerHTML = `
        <div class="suggestion-title">✂️ Remove Spam Words</div>
        <div class="suggestion-text">Remove ${removableMatches.length} detected spam word(s) for a cleaner message.</div>
        <div class="suggestion-before-after">
          <div class="suggestion-before">❌ Original: "${text.substring(0, 50)}..."</div>
          <div class="suggestion-after">✅ Cleaned: "${cleaned.substring(0, 50)}..."</div>
        </div>
      `;
      suggestionsContainer.appendChild(suggestion);
    }
  }

  // Suggestion 2: Reduce punctuation
  const ling = analysis?.linguistic || {};
  if (ling.punctuation_ratio && ling.punctuation_ratio > 0.15) {
    const suggestion = document.createElement('div');
    suggestion.className = 'suggestion-card';
    let cleaned = text.replace(/([!?.])\1+/g, '$1').replace(/[!?]{2,}/g, '!');
    suggestion.innerHTML = `
      <div class="suggestion-title">📝 Reduce Excessive Punctuation</div>
      <div class="suggestion-text">Your message has ${(ling.punctuation_ratio * 100).toFixed(1)}% punctuation. Reduce for better legitimacy.</div>
      <div class="suggestion-before-after">
        <div class="suggestion-before">❌ Before: "Hello!!! Click now!!!"</div>
        <div class="suggestion-after">✅ After: "Hello! Click now!"</div>
      </div>
    `;
    suggestionsContainer.appendChild(suggestion);
  }

  // Suggestion 3: Reduce CAPS
  if (ling.caps_ratio && ling.caps_ratio > 0.25) {
    const suggestion = document.createElement('div');
    suggestion.className = 'suggestion-card';
    suggestion.innerHTML = `
      <div class="suggestion-title">🔤 Reduce CAPS LOCK</div>
      <div class="suggestion-text">Your message has ${(ling.caps_ratio * 100).toFixed(1)}% uppercase letters. Spam often uses excessive caps.</div>
      <div class="suggestion-before-after">
        <div class="suggestion-before">❌ Before: "BUY NOW!!!"</div>
        <div class="suggestion-after">✅ After: "Buy now!"</div>
      </div>
    `;
    suggestionsContainer.appendChild(suggestion);
  }

  // Suggestion 4: Check URLs/Emails
  if (ling.urls && ling.urls > 0) {
    const suggestion = document.createElement('div');
    suggestion.className = 'suggestion-card';
    suggestion.innerHTML = `
      <div class="suggestion-title">🔗 URL Detected</div>
      <div class="suggestion-text">Your message contains ${ling.urls} URL(s). Emails with links are often considered spam. Ensure the link is trustworthy.</div>
    `;
    suggestionsContainer.appendChild(suggestion);
  }

  // Suggestion 5: Message length
  if (ling.words && ling.words > 100) {
    const suggestion = document.createElement('div');
    suggestion.className = 'suggestion-card';
    suggestion.innerHTML = `
      <div class="suggestion-title">📏 Long Message</div>
      <div class="suggestion-text">Your message is ${ling.words} words long. Consider making it more concise.</div>
    `;
    suggestionsContainer.appendChild(suggestion);
  }
}

// Generate Text Health Metrics
function generateHealthMetrics(text, analysis) {
  const healthContainer = document.getElementById('healthMetrics');
  const ling = analysis?.linguistic || {};
  const entropy = analysis?.entropy || {};

  healthContainer.innerHTML = '';

  // Metric 1: Word Uniqueness
  let uniqueScore = ling.words ? Math.max(0, 100 - (ling.repetitive_score || 0)) : 0;
  healthContainer.innerHTML += `
    <div class="health-metric">
      <span class="health-metric-name">Word Uniqueness</span>
      <div class="health-metric-bar">
        <div class="health-metric-fill ${uniqueScore > 70 ? 'good' : uniqueScore > 40 ? 'warning' : 'bad'}" style="width: ${uniqueScore}%"></div>
      </div>
      <span class="health-metric-value">${uniqueScore.toFixed(0)}%</span>
    </div>
  `;

  // Metric 2: Punctuation Health
  let punctScore = ling.punctuation_ratio ? Math.max(0, 100 - (ling.punctuation_ratio * 500)) : 100;
  healthContainer.innerHTML += `
    <div class="health-metric">
      <span class="health-metric-name">Punctuation Balance</span>
      <div class="health-metric-bar">
        <div class="health-metric-fill ${punctScore > 70 ? 'good' : punctScore > 40 ? 'warning' : 'bad'}" style="width: ${punctScore}%"></div>
      </div>
      <span class="health-metric-value">${punctScore.toFixed(0)}%</span>
    </div>
  `;

  // Metric 3: Case Balance
  let caseScore = ling.caps_ratio ? Math.max(0, 100 - (ling.caps_ratio * 300)) : 100;
  healthContainer.innerHTML += `
    <div class="health-metric">
      <span class="health-metric-name">Case Balance</span>
      <div class="health-metric-bar">
        <div class="health-metric-fill ${caseScore > 70 ? 'good' : caseScore > 40 ? 'warning' : 'bad'}" style="width: ${caseScore}%"></div>
      </div>
      <span class="health-metric-value">${caseScore.toFixed(0)}%</span>
    </div>
  `;

  // Metric 4: Entropy (text randomness)
  let entropyScore = entropy.entropy ? Math.max(0, 100 - (entropy.entropy * 20)) : 100;
  healthContainer.innerHTML += `
    <div class="health-metric">
      <span class="health-metric-name">Text Coherence</span>
      <div class="health-metric-bar">
        <div class="health-metric-fill ${entropyScore > 70 ? 'good' : entropyScore > 40 ? 'warning' : 'bad'}" style="width: ${entropyScore}%"></div>
      </div>
      <span class="health-metric-value">${entropyScore.toFixed(0)}%</span>
    </div>
  `;

  // Metric 5: Contact Info Ratio
  let contactScore = ling.emails || ling.phones || ling.urls ? 50 : 100;
  healthContainer.innerHTML += `
    <div class="health-metric">
      <span class="health-metric-name">Contact Info Safety</span>
      <div class="health-metric-bar">
        <div class="health-metric-fill ${contactScore > 70 ? 'good' : contactScore > 40 ? 'warning' : 'bad'}" style="width: ${contactScore}%"></div>
      </div>
      <span class="health-metric-value">${contactScore.toFixed(0)}%</span>
    </div>
  `;
}

// Generate Word Frequency Analysis
function generateWordFrequency(text) {
  const freqContainer = document.getElementById('wordFrequency');
  freqContainer.innerHTML = '';

  const words = text.toLowerCase().match(/\b\w+\b/g) || [];
  const freq = {};

  words.forEach(word => {
    if (word.length > 3) { // Only words > 3 chars
      freq[word] = (freq[word] || 0) + 1;
    }
  });

  // Sort by frequency
  const sorted = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10); // Top 10 words

  if (sorted.length === 0) {
    freqContainer.innerHTML = '<div style="padding: 20px; text-align: center; color: #999;">No words to analyze</div>';
    return;
  }

  const maxFreq = sorted[0][1];

  sorted.forEach(([word, count]) => {
    const percentage = (count / maxFreq) * 100;
    freqContainer.innerHTML += `
      <div class="word-frequency-item">
        <div class="word-freq-label">"${escapeHtml(word)}"</div>
        <div class="word-freq-bar">
          <div class="word-freq-fill" style="width: ${percentage}%">${percentage > 20 ? count : ''}</div>
        </div>
        <div class="word-freq-count">×${count}</div>
      </div>
    `;
  });
}

// Generate Pattern Analysis
function generatePatternAnalysis(text, analysis) {
  const patternContainer = document.getElementById('patternAnalysis');
  const entropy = analysis?.entropy || {};
  const ling = analysis?.linguistic || {};

  patternContainer.innerHTML = `
    <div style="padding: 20px;">
      <div style="margin-bottom: 15px;">
        <strong>Shannon Entropy:</strong> ${(entropy.entropy || 0).toFixed(2)}/8.0
        <div style="font-size: 12px; color: #666; margin-top: 4px;">
          ${entropy.entropy > 5 ? '⚠️ High randomness detected - possible obfuscation' : '✓ Normal text pattern'}
        </div>
      </div>

      <div style="margin-bottom: 15px;">
        <strong>Special Characters:</strong> ${(entropy.special_char_ratio * 100 || 0).toFixed(1)}%
        <div style="font-size: 12px; color: #666; margin-top: 4px;">
          ${entropy.special_char_ratio > 0.3 ? '⚠️ Excessive special characters' : '✓ Normal amount'}
        </div>
      </div>

      <div style="margin-bottom: 15px;">
        <strong>Obfuscation Score:</strong> ${entropy.obfuscation_score || 0}/100
        <div style="font-size: 12px; color: #666; margin-top: 4px;">
          ${entropy.obfuscation_score > 30 ? '🚨 Likely obfuscated spam' : '✓ Normal patterns'}
        </div>
      </div>

      <div>
        <strong>Detected Patterns:</strong>
        <ul style="margin: 10px 0 0 20px; font-size: 13px;">
          <li>${ling.urls ? `${ling.urls} URL(s)` : 'No URLs'}</li>
          <li>${ling.emails ? `${ling.emails} Email(s)` : 'No emails'}</li>
          <li>${ling.phones ? `${ling.phones} Phone(s)` : 'No phone numbers'}</li>
          <li>${ling.repetitive_score > 40 ? 'High repetition detected' : 'Normal repetition'}</li>
        </ul>
      </div>
    </div>
  `;
}

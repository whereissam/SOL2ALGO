import React, { useState, useCallback } from 'react';
import { Bug, AlertTriangle, CheckCircle, Code, Lightbulb, Search, Upload } from 'lucide-react';
import { getApiUrl, API_CONFIG } from '../config/api';
import { MarkdownRenderer } from './MarkdownRenderer';

interface DebugSession {
  id: string;
  title: string;
  code: string;
  error_message: string;
  platform: 'solidity' | 'algorand' | 'both';
  timestamp: Date;
}

interface DebugAnalysis {
  error_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  potential_causes: string[];
  suggested_fixes: string[];
  code_examples: string[];
  migration_notes: string;
}

const errorCategories = [
  { value: 'syntax', label: 'Syntax Error', icon: Code },
  { value: 'logic', label: 'Logic Error', icon: Bug },
  { value: 'gas', label: 'Gas Optimization', icon: AlertTriangle },
  { value: 'security', label: 'Security Issue', icon: AlertTriangle },
  { value: 'migration', label: 'Migration Issue', icon: Search },
  { value: 'compatibility', label: 'Compatibility', icon: CheckCircle }
];

const DebuggingAssistant: React.FC = () => {
  const [activeSession, setActiveSession] = useState<DebugSession | null>(null);
  const [sessions, setSessions] = useState<DebugSession[]>([]);
  const [analysis, setAnalysis] = useState<DebugAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Form state
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [platform, setPlatform] = useState<'solidity' | 'algorand' | 'both'>('solidity');
  const [selectedCategory, setSelectedCategory] = useState('');

  const createDebugSession = useCallback(() => {
    if (!code.trim() || !errorMessage.trim()) return;

    const newSession: DebugSession = {
      id: Date.now().toString(),
      title: `Debug Session ${sessions.length + 1}`,
      code,
      error_message: errorMessage,
      platform,
      timestamp: new Date()
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSession(newSession);
    
    // Clear form
    setCode('');
    setErrorMessage('');
  }, [code, errorMessage, platform, sessions.length]);

  const analyzeError = useCallback(async (session: DebugSession) => {
    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      const debugQuery = `Debug this ${session.platform} smart contract error:

Error Message: ${session.error_message}

Code:
\`\`\`${session.platform}
${session.code}
\`\`\`

Please analyze:
1. What type of error this is
2. Potential root causes
3. Step-by-step fix suggestions
4. Code examples for fixes
5. Migration considerations if applicable
6. How to prevent similar issues

Category: ${selectedCategory || 'general'}`;

      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.RAG_QUERY), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          query: debugQuery,
          limit: 3
        })
      });

      const data = await response.json();
      
      if (data.success && data.data) {
        // Parse the AI response into structured analysis
        const analysisText = data.data;
        
        setAnalysis({
          error_type: selectedCategory || extractErrorType(analysisText),
          severity: extractSeverity(analysisText),
          description: extractSection(analysisText, 'description|analysis') || 'Error analysis provided.',
          potential_causes: extractList(analysisText, 'causes?|reasons?') || ['Analysis provided in description'],
          suggested_fixes: extractList(analysisText, 'fix|solution|steps') || ['Fix suggestions provided in description'],
          code_examples: extractCodeBlocks(analysisText) || [],
          migration_notes: extractSection(analysisText, 'migration|algorand') || ''
        });
      }
    } catch (error) {
      console.error('Debug analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  }, [selectedCategory]);

  const loadExampleError = useCallback((type: string) => {
    const examples = {
      syntax: {
        code: `pragma solidity ^0.8.0;

contract MyContract {
    uint256 public value;
    
    function setValue(uint256 _value) public {
        value = _value  // Missing semicolon
    }
}`,
        error: "ParserError: Expected ';' but got '}'"
      },
      logic: {
        code: `function transfer(address to, uint256 amount) public {
    require(balance[msg.sender] >= amount, "Insufficient balance");
    balance[msg.sender] -= amount;
    balance[to] += amount;  // Potential overflow
}`,
        error: "Arithmetic overflow/underflow in balance calculation"
      },
      gas: {
        code: `function processArray(uint256[] memory arr) public {
    for(uint i = 0; i < arr.length; i++) {
        // Expensive operation in loop
        storage_array.push(arr[i]);
    }
}`,
        error: "Transaction runs out of gas for large arrays"
      },
      security: {
        code: `function withdraw() public {
    uint256 amount = balances[msg.sender];
    (bool success, ) = msg.sender.call{value: amount}("");
    require(success, "Transfer failed");
    balances[msg.sender] = 0;  // State change after external call
}`,
        error: "Potential reentrancy attack vulnerability"
      }
    };

    const example = examples[type as keyof typeof examples];
    if (example) {
      setCode(example.code);
      setErrorMessage(example.error);
      setSelectedCategory(type);
    }
  }, []);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-700 bg-red-50 border-red-200';
      case 'high': return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'medium': return 'text-yellow-700 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-blue-700 bg-blue-50 border-blue-200';
      default: return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center justify-center gap-2">
          <Bug className="w-8 h-8 text-red-600" />
          Smart Contract Debugging Assistant
        </h2>
        <p className="text-gray-600">Analyze errors, get fix suggestions, and debug your smart contracts</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Debug Form */}
        <div className="lg:col-span-1 space-y-6">
          {/* Quick Examples */}
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 mb-3">Quick Examples</h3>
            <div className="space-y-2">
              {errorCategories.slice(0, 4).map((category) => {
                const Icon = category.icon;
                return (
                  <button
                    key={category.value}
                    onClick={() => loadExampleError(category.value)}
                    className="w-full p-2 text-left rounded-md border border-gray-200 hover:bg-gray-50 flex items-center gap-2 text-sm"
                  >
                    <Icon className="w-4 h-4" />
                    {category.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Debug Form */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Create Debug Session</h3>
            
            {/* Platform Selection */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Platform</label>
              <div className="flex gap-2">
                {[
                  { value: 'solidity', label: 'Solidity' },
                  { value: 'algorand', label: 'Algorand' },
                  { value: 'both', label: 'Both' }
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setPlatform(option.value as any)}
                    className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                      platform === option.value
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Error Category */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Error Category (Optional)</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Auto-detect</option>
                {errorCategories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Code Input */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Code</label>
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your smart contract code here..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm resize-vertical"
                rows={8}
              />
            </div>

            {/* Error Message */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Error Message</label>
              <textarea
                value={errorMessage}
                onChange={(e) => setErrorMessage(e.target.value)}
                placeholder="Enter the error message or describe the issue..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-vertical"
                rows={3}
              />
            </div>

            {/* Submit Button */}
            <button
              onClick={createDebugSession}
              disabled={!code.trim() || !errorMessage.trim()}
              className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-md transition-colors flex items-center justify-center gap-2"
            >
              <Bug className="w-4 h-4" />
              Start Debug Session
            </button>
          </div>

          {/* Session History */}
          {sessions.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="text-lg font-medium text-gray-900 mb-3">Session History</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {sessions.map((session) => (
                  <button
                    key={session.id}
                    onClick={() => setActiveSession(session)}
                    className={`w-full p-2 text-left rounded-md border transition-colors ${
                      activeSession?.id === session.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="text-sm font-medium text-gray-900">{session.title}</div>
                    <div className="text-xs text-gray-500">
                      {session.platform} • {session.timestamp.toLocaleTimeString()}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - Analysis Results */}
        <div className="lg:col-span-2">
          {activeSession ? (
            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              {/* Session Header */}
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">{activeSession.title}</h3>
                    <p className="text-sm text-gray-500">
                      {activeSession.platform} • {activeSession.timestamp.toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => analyzeError(activeSession)}
                    disabled={isAnalyzing}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-md transition-colors flex items-center gap-2"
                  >
                    {isAnalyzing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" />
                        Analyze Error
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Session Content */}
              <div className="p-6 space-y-6">
                {/* Error Message */}
                <div className="space-y-2">
                  <h4 className="font-medium text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    Error Message
                  </h4>
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                    <code className="text-sm text-red-700">{activeSession.error_message}</code>
                  </div>
                </div>

                {/* Code */}
                <div className="space-y-2">
                  <h4 className="font-medium text-gray-900 flex items-center gap-2">
                    <Code className="w-4 h-4" />
                    Code
                  </h4>
                  <div className="border border-gray-200 rounded-md overflow-hidden">
                    <pre className="p-4 text-sm overflow-x-auto bg-gray-50">
                      <code>{activeSession.code}</code>
                    </pre>
                  </div>
                </div>

                {/* Analysis Results */}
                {analysis && (
                  <div className="space-y-6">
                    <h4 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-yellow-600" />
                      Analysis Results
                    </h4>

                    {/* Error Type and Severity */}
                    <div className="flex items-center gap-4">
                      <div className={`px-3 py-1 rounded-full text-sm font-medium border ${getSeverityColor(analysis.severity)}`}>
                        {analysis.severity.toUpperCase()} SEVERITY
                      </div>
                      <div className="text-sm text-gray-600">
                        Type: <span className="font-medium">{analysis.error_type}</span>
                      </div>
                    </div>

                    {/* Description */}
                    <div className="prose prose-sm max-w-none">
                      <h5 className="font-medium text-gray-900">Description</h5>
                      <MarkdownRenderer content={analysis.description} />
                    </div>

                    {/* Potential Causes */}
                    {analysis.potential_causes.length > 0 && (
                      <div>
                        <h5 className="font-medium text-gray-900 mb-2">Potential Causes</h5>
                        <ul className="space-y-1">
                          {analysis.potential_causes.map((cause, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                              <span className="text-sm text-gray-700">{cause}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Suggested Fixes */}
                    {analysis.suggested_fixes.length > 0 && (
                      <div>
                        <h5 className="font-medium text-gray-900 mb-2">Suggested Fixes</h5>
                        <ol className="space-y-2">
                          {analysis.suggested_fixes.map((fix, index) => (
                            <li key={index} className="flex items-start gap-2">
                              <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                              <span className="text-sm text-gray-700">{fix}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Code Examples */}
                    {analysis.code_examples.length > 0 && (
                      <div>
                        <h5 className="font-medium text-gray-900 mb-2">Fix Examples</h5>
                        {analysis.code_examples.map((example, index) => (
                          <div key={index} className="border border-gray-200 rounded-md overflow-hidden mb-3">
                            <pre className="p-4 text-sm overflow-x-auto bg-gray-50">
                              <code>{example}</code>
                            </pre>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Migration Notes */}
                    {analysis.migration_notes && (
                      <div className="border-l-4 border-blue-400 bg-blue-50 p-4">
                        <h5 className="font-medium text-blue-900 mb-2">Migration Notes</h5>
                        <div className="prose prose-sm max-w-none text-blue-800">
                          <MarkdownRenderer content={analysis.migration_notes} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
              <Bug className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Debug Session Active</h3>
              <p className="text-gray-500 mb-4">Create a debug session or select one from your history to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Helper functions to parse AI response
function extractErrorType(content: string): string {
  const typeMatch = content.match(/(?:error\s*type|type\s*of\s*error)[:\s]*([^.\n]+)/i);
  return typeMatch ? typeMatch[1].trim() : 'Unknown';
}

function extractSeverity(content: string): 'low' | 'medium' | 'high' | 'critical' {
  const severityMatch = content.match(/severity[:\s]*(critical|high|medium|low)/i);
  if (!severityMatch) return 'medium';
  return severityMatch[1].toLowerCase() as any;
}

function extractSection(content: string, sectionName: string): string | null {
  const regex = new RegExp(`(?:${sectionName})[:\\s]*(.*?)(?=\\n\\n|\\n[A-Z]|$)`, 'is');
  const match = content.match(regex);
  return match ? match[1].trim() : null;
}

function extractList(content: string, listName: string): string[] | null {
  const sectionContent = extractSection(content, listName);
  if (!sectionContent) return null;
  
  return sectionContent
    .split('\n')
    .filter(line => line.trim().match(/^[-•*]\s+/) || line.trim().match(/^\d+\.\s+/))
    .map(line => line.replace(/^[-•*\d.]\s*/, '').trim())
    .filter(Boolean);
}

function extractCodeBlocks(content: string): string[] {
  const codeBlocks = content.match(/```[\s\S]*?```/g);
  if (!codeBlocks) return [];
  
  return codeBlocks.map(block => 
    block.replace(/```\w*\n?/, '').replace(/```$/, '').trim()
  );
}

export default DebuggingAssistant;
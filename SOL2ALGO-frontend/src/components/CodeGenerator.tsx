import React, { useState, useCallback } from 'react';
import { Code2, Download, Copy, Zap, FileCode, GitBranch, AlertTriangle, CheckCircle } from 'lucide-react';
import { getApiUrl, API_CONFIG } from '../config/api';
import { MarkdownRenderer } from './MarkdownRenderer';

interface CodeGenerationRequest {
  contract_type: 'erc20' | 'erc721' | 'erc1155' | 'defi' | 'dao' | 'custom';
  features: string[];
  architecture_preferences: {
    use_libraries: boolean;
    include_tests: boolean;
    add_documentation: boolean;
    optimize_gas: boolean;
  };
  custom_requirements: string;
}

interface GeneratedCode {
  solidity_code: string;
  algorand_code: string;
  migration_notes: string;
  architecture_recommendations: string;
  potential_issues: string[];
  testing_strategy: string;
}

const contractTypes = [
  { value: 'erc20', label: 'ERC20 Token', description: 'Fungible token standard' },
  { value: 'erc721', label: 'ERC721 NFT', description: 'Non-fungible token standard' },
  { value: 'erc1155', label: 'ERC1155 Multi-Token', description: 'Multi-token standard' },
  { value: 'defi', label: 'DeFi Protocol', description: 'Decentralized finance contracts' },
  { value: 'dao', label: 'DAO Governance', description: 'Governance and voting contracts' },
  { value: 'custom', label: 'Custom Contract', description: 'Custom smart contract logic' }
];

const commonFeatures = [
  'Pausable functionality',
  'Access control (roles)',
  'Upgradeable proxy pattern',
  'Batch operations',
  'Meta-transactions',
  'Time-locked operations',
  'Multi-signature support',
  'Fee collection',
  'Staking mechanisms',
  'Reward distribution'
];

const CodeGenerator: React.FC = () => {
  const [request, setRequest] = useState<CodeGenerationRequest>({
    contract_type: 'erc20',
    features: [],
    architecture_preferences: {
      use_libraries: true,
      include_tests: true,
      add_documentation: true,
      optimize_gas: false
    },
    custom_requirements: ''
  });

  const [generatedCode, setGeneratedCode] = useState<GeneratedCode | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'solidity' | 'algorand' | 'notes' | 'architecture'>('solidity');

  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    
    try {
      const query = `Generate a ${request.contract_type} smart contract migration from Solidity to Algorand with the following features: ${request.features.join(', ')}. 
      
      Requirements: ${request.custom_requirements}
      
      Architecture preferences:
      - Use libraries: ${request.architecture_preferences.use_libraries}
      - Include tests: ${request.architecture_preferences.include_tests}
      - Add documentation: ${request.architecture_preferences.add_documentation}
      - Optimize for gas: ${request.architecture_preferences.optimize_gas}
      
      Please provide both Solidity and Algorand implementations, migration notes, architecture recommendations, potential issues, and testing strategy.`;

      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.CODE_GENERATION), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });

      const data = await response.json();
      
      if (data.success && data.data) {
        // Parse the structured response to extract code sections
        const summary = data.data.summary || data.data;
        const examples = data.data.examples || [];
        
        // Mock structured response for demonstration
        // In practice, you'd parse the AI response more intelligently
        setGeneratedCode({
          solidity_code: examples.find(e => e.title.toLowerCase().includes('solidity'))?.code || 
                        extractCodeSection(summary, 'solidity') || 
                        '// Solidity code will be generated here',
          algorand_code: examples.find(e => e.title.toLowerCase().includes('algorand'))?.code || 
                        extractCodeSection(summary, 'algorand') || 
                        '# Algorand code will be generated here',
          migration_notes: extractSection(summary, 'migration') || 'Migration notes will be provided here.',
          architecture_recommendations: extractSection(summary, 'architecture') || 'Architecture recommendations will be provided here.',
          potential_issues: extractIssues(summary) || ['Potential issues will be identified here'],
          testing_strategy: extractSection(summary, 'testing') || 'Testing strategy will be outlined here.'
        });
      }
    } catch (error) {
      console.error('Code generation error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [request]);

  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const handleDownload = useCallback((content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center justify-center gap-2">
          <Code2 className="w-8 h-8" />
          Smart Contract Code Generator
        </h2>
        <p className="text-gray-600">Generate and migrate smart contracts from Solidity to Algorand</p>
      </div>

      {/* Configuration Panel */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-6">
        <h3 className="text-lg font-medium text-gray-900">Configuration</h3>
        
        {/* Contract Type */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Contract Type</label>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {contractTypes.map((type) => (
              <button
                key={type.value}
                onClick={() => setRequest(prev => ({ ...prev, contract_type: type.value as any }))}
                className={`p-3 rounded-lg border-2 text-left transition-all duration-200 ${
                  request.contract_type === type.value
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-medium text-sm">{type.label}</div>
                <div className="text-xs text-gray-500 mt-1">{type.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Features */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Features</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {commonFeatures.map((feature) => (
              <label key={feature} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={request.features.includes(feature)}
                  onChange={(e) => {
                    setRequest(prev => ({
                      ...prev,
                      features: e.target.checked
                        ? [...prev.features, feature]
                        : prev.features.filter(f => f !== feature)
                    }));
                  }}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">{feature}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Architecture Preferences */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Architecture Preferences</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(request.architecture_preferences).map(([key, value]) => (
              <label key={key} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => {
                    setRequest(prev => ({
                      ...prev,
                      architecture_preferences: {
                        ...prev.architecture_preferences,
                        [key]: e.target.checked
                      }
                    }));
                  }}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Custom Requirements */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Custom Requirements</label>
          <textarea
            value={request.custom_requirements}
            onChange={(e) => setRequest(prev => ({ ...prev, custom_requirements: e.target.value }))}
            placeholder="Describe any specific requirements, business logic, or constraints..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical"
            rows={4}
          />
        </div>

        {/* Generate Button */}
        <button
          onClick={handleGenerate}
          disabled={isLoading}
          className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              Generate Code
            </>
          )}
        </button>
      </div>

      {/* Generated Code Display */}
      {generatedCode && (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          {/* Tabs */}
          <div className="border-b border-gray-200">
            <div className="flex overflow-x-auto">
              {[
                { key: 'solidity', label: 'Solidity', icon: FileCode },
                { key: 'algorand', label: 'Algorand', icon: GitBranch },
                { key: 'notes', label: 'Migration Notes', icon: FileCode },
                { key: 'architecture', label: 'Architecture', icon: Code2 }
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as any)}
                    className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors duration-200 flex items-center gap-2 ${
                      activeTab === tab.key
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {/* Solidity Code */}
            {activeTab === 'solidity' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-gray-900">Solidity Implementation</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(generatedCode.solidity_code)}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                    <button
                      onClick={() => handleDownload(generatedCode.solidity_code, 'contract.sol')}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </button>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <pre className="p-4 text-sm overflow-x-auto bg-gray-50">
                    <code className="language-solidity">{generatedCode.solidity_code}</code>
                  </pre>
                </div>
              </div>
            )}

            {/* Algorand Code */}
            {activeTab === 'algorand' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-gray-900">Algorand Implementation</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopy(generatedCode.algorand_code)}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                    <button
                      onClick={() => handleDownload(generatedCode.algorand_code, 'contract.py')}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </button>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <pre className="p-4 text-sm overflow-x-auto bg-gray-50">
                    <code className="language-python">{generatedCode.algorand_code}</code>
                  </pre>
                </div>
              </div>
            )}

            {/* Migration Notes */}
            {activeTab === 'notes' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900">Migration Notes</h3>
                <div className="prose prose-sm max-w-none">
                  <MarkdownRenderer content={generatedCode.migration_notes} />
                </div>
                
                {/* Potential Issues */}
                {generatedCode.potential_issues.length > 0 && (
                  <div className="border-l-4 border-yellow-400 bg-yellow-50 p-4">
                    <div className="flex items-start">
                      <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                      <div className="ml-3">
                        <h4 className="text-sm font-medium text-yellow-800">Potential Issues</h4>
                        <ul className="mt-2 text-sm text-yellow-700 space-y-1">
                          {generatedCode.potential_issues.map((issue, index) => (
                            <li key={index}>• {issue}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Architecture Recommendations */}
            {activeTab === 'architecture' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900">Architecture Recommendations</h3>
                <div className="prose prose-sm max-w-none">
                  <MarkdownRenderer content={generatedCode.architecture_recommendations} />
                </div>
                
                {/* Testing Strategy */}
                <div className="border-l-4 border-green-400 bg-green-50 p-4">
                  <div className="flex items-start">
                    <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                    <div className="ml-3">
                      <h4 className="text-sm font-medium text-green-800">Testing Strategy</h4>
                      <div className="mt-2 text-sm text-green-700">
                        <MarkdownRenderer content={generatedCode.testing_strategy} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Helper functions to extract sections from AI response
function extractCodeSection(content: string, language: string): string | null {
  const regex = new RegExp(`\`\`\`${language}([\\s\\S]*?)\`\`\``, 'i');
  const match = content.match(regex);
  return match ? match[1].trim() : null;
}

function extractSection(content: string, sectionName: string): string | null {
  const regex = new RegExp(`${sectionName}[:\\s]*(.*?)(?=\\n\\n|$)`, 'is');
  const match = content.match(regex);
  return match ? match[1].trim() : null;
}

function extractIssues(content: string): string[] | null {
  const issuesSection = extractSection(content, 'issues?|problems?|concerns?');
  if (!issuesSection) return null;
  
  return issuesSection
    .split('\n')
    .filter(line => line.trim().startsWith('-') || line.trim().startsWith('•'))
    .map(line => line.replace(/^[-•]\s*/, '').trim())
    .filter(Boolean);
}

export default CodeGenerator;
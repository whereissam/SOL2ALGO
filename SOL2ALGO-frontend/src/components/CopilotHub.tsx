import React, { useState, useCallback, useMemo } from 'react';
import { 
  Zap, Search, Code2, Bug, BookOpen, Settings, 
  Sparkles, ArrowRight, Clock, CheckCircle, 
  TrendingUp, FileText, Lightbulb
} from 'lucide-react';
import MCPIntegrationService from '../services/mcpIntegration';
import { MarkdownRenderer } from './MarkdownRenderer';

interface CopilotSession {
  id: string;
  type: 'search' | 'generate' | 'debug' | 'architecture';
  title: string;
  timestamp: Date;
  status: 'active' | 'completed' | 'failed';
  result?: any;
}

interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<any>;
  action: () => void;
  category: string;
}

const CopilotHub: React.FC = () => {
  const [sessions, setSessions] = useState<CopilotSession[]>([]);
  const [activeSession, setActiveSession] = useState<CopilotSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mcpService] = useState(() => MCPIntegrationService.getInstance());

  // Quick actions for common tasks
  const quickActions: QuickAction[] = useMemo(() => [
    {
      id: 'search-patterns',
      title: 'Search Contract Patterns',
      description: 'Find similar contracts and implementation patterns',
      icon: Search,
      category: 'Discovery',
      action: () => handleQuickAction('search', 'Search for ERC20 token patterns')
    },
    {
      id: 'generate-erc20',
      title: 'Generate ERC20 Migration',
      description: 'Create a complete ERC20 to Algorand ASA migration',
      icon: Code2,
      category: 'Generation',
      action: () => handleQuickAction('generate', 'Generate ERC20 token migration to Algorand')
    },
    {
      id: 'debug-gas',
      title: 'Debug Gas Issues',
      description: 'Analyze and fix gas optimization problems',
      icon: Bug,
      category: 'Debugging',
      action: () => handleQuickAction('debug', 'Help me optimize gas usage in my smart contract')
    },
    {
      id: 'architecture-defi',
      title: 'DeFi Architecture Guide',
      description: 'Get guidance for complex DeFi protocol migrations',
      icon: BookOpen,
      category: 'Architecture',
      action: () => handleQuickAction('architecture', 'Provide architecture guidance for migrating a DeFi lending protocol')
    },
    {
      id: 'best-practices',
      title: 'Security Best Practices',
      description: 'Learn security considerations for cross-chain migration',
      icon: Settings,
      category: 'Security',
      action: () => handleQuickAction('search', 'What are the security best practices for Solidity to Algorand migration?')
    },
    {
      id: 'testing-strategy',
      title: 'Testing Strategy',
      description: 'Generate comprehensive testing approaches',
      icon: CheckCircle,
      category: 'Testing',
      action: () => handleQuickAction('generate', 'Generate a testing strategy for migrated smart contracts')
    }
  ], []);

  const handleQuickAction = useCallback(async (type: CopilotSession['type'], query: string) => {
    const sessionId = Date.now().toString();
    const newSession: CopilotSession = {
      id: sessionId,
      type,
      title: query.substring(0, 50) + (query.length > 50 ? '...' : ''),
      timestamp: new Date(),
      status: 'active'
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSession(newSession);
    setIsLoading(true);

    try {
      let result;
      
      switch (type) {
        case 'search':
          result = await mcpService.searchSimilarContracts(query, 'both');
          break;
        case 'generate':
          result = await mcpService.generateCode('custom', [], query, true);
          break;
        case 'debug':
          // For debug, we'll use the architecture guidance as a fallback
          result = await mcpService.getArchitectureGuidance('custom', 'medium', 'algorand');
          break;
        case 'architecture':
          result = await mcpService.getArchitectureGuidance('defi', 'complex', 'algorand');
          break;
      }

      // Update session with result
      setSessions(prev => 
        prev.map(s => 
          s.id === sessionId 
            ? { ...s, status: result ? 'completed' : 'failed', result }
            : s
        )
      );

      setActiveSession(prev => 
        prev?.id === sessionId 
          ? { ...prev, status: result ? 'completed' : 'failed', result }
          : prev
      );
    } catch (error) {
      console.error('Quick action error:', error);
      setSessions(prev => 
        prev.map(s => 
          s.id === sessionId 
            ? { ...s, status: 'failed' }
            : s
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [mcpService]);

  const getSessionIcon = (type: CopilotSession['type']) => {
    switch (type) {
      case 'search': return Search;
      case 'generate': return Code2;
      case 'debug': return Bug;
      case 'architecture': return BookOpen;
      default: return Zap;
    }
  };

  const getStatusColor = (status: CopilotSession['status']) => {
    switch (status) {
      case 'active': return 'text-blue-600 bg-blue-50';
      case 'completed': return 'text-green-600 bg-green-50';
      case 'failed': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const categories = useMemo(() => {
    const categoryMap: Record<string, QuickAction[]> = {};
    quickActions.forEach(action => {
      if (!categoryMap[action.category]) {
        categoryMap[action.category] = [];
      }
      categoryMap[action.category].push(action);
    });
    return categoryMap;
  }, [quickActions]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="flex items-center justify-center gap-3">
          <Sparkles className="w-10 h-10 text-blue-600" />
          <h1 className="text-3xl font-bold text-gray-900">AI Copilot Hub</h1>
        </div>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Your intelligent assistant for smart contract migration. Get AI-powered help with code generation, 
          debugging, architecture guidance, and more.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <TrendingUp className="w-6 h-6 text-green-600 mx-auto mb-2" />
          <div className="text-lg font-semibold text-gray-900">{sessions.length}</div>
          <div className="text-xs text-gray-500">Total Sessions</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <CheckCircle className="w-6 h-6 text-blue-600 mx-auto mb-2" />
          <div className="text-lg font-semibold text-gray-900">
            {sessions.filter(s => s.status === 'completed').length}
          </div>
          <div className="text-xs text-gray-500">Completed</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <Clock className="w-6 h-6 text-orange-600 mx-auto mb-2" />
          <div className="text-lg font-semibold text-gray-900">
            {sessions.filter(s => s.status === 'active').length}
          </div>
          <div className="text-xs text-gray-500">Active</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <Lightbulb className="w-6 h-6 text-purple-600 mx-auto mb-2" />
          <div className="text-lg font-semibold text-gray-900">AI-Powered</div>
          <div className="text-xs text-gray-500">Intelligence</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold text-gray-900">Quick Actions</h2>
        
        {Object.entries(categories).map(([category, actions]) => (
          <div key={category} className="space-y-3">
            <h3 className="text-sm font-medium text-gray-700 uppercase tracking-wide">
              {category}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {actions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    onClick={action.action}
                    disabled={isLoading}
                    className="bg-white border border-gray-200 rounded-lg p-4 text-left hover:border-blue-300 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <Icon className="w-6 h-6 text-blue-600 group-hover:text-blue-700" />
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-all" />
                    </div>
                    <h4 className="font-medium text-gray-900 mb-2">{action.title}</h4>
                    <p className="text-sm text-gray-600">{action.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Session History and Active Session */}
      {sessions.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Session History */}
          <div className="lg:col-span-1 space-y-4">
            <h2 className="text-xl font-semibold text-gray-900">Recent Sessions</h2>
            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <div className="max-h-96 overflow-y-auto">
                {sessions.map((session) => {
                  const Icon = getSessionIcon(session.type);
                  return (
                    <button
                      key={session.id}
                      onClick={() => setActiveSession(session)}
                      className={`w-full p-4 text-left border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                        activeSession?.id === session.id ? 'bg-blue-50 border-blue-200' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <Icon className="w-4 h-4 text-gray-600 mt-0.5" />
                        <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(session.status)}`}>
                          {session.status}
                        </span>
                      </div>
                      <h4 className="font-medium text-gray-900 text-sm mb-1">
                        {session.title}
                      </h4>
                      <p className="text-xs text-gray-500">
                        {session.timestamp.toLocaleString()}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Session Details */}
          <div className="lg:col-span-2">
            {activeSession ? (
              <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {React.createElement(getSessionIcon(activeSession.type), {
                        className: "w-5 h-5 text-gray-600"
                      })}
                      <div>
                        <h3 className="font-medium text-gray-900">{activeSession.title}</h3>
                        <p className="text-sm text-gray-500">
                          {activeSession.type} • {activeSession.timestamp.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 text-sm rounded-full ${getStatusColor(activeSession.status)}`}>
                      {activeSession.status}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  {isLoading && activeSession.status === 'active' ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-gray-600">Processing your request...</span>
                      </div>
                    </div>
                  ) : activeSession.result ? (
                    <div className="space-y-6">
                      {/* Render results based on session type */}
                      {activeSession.type === 'search' && Array.isArray(activeSession.result) && (
                        <div className="space-y-4">
                          <h4 className="font-medium text-gray-900">Search Results</h4>
                          {activeSession.result.map((item: any, index: number) => (
                            <div key={index} className="border border-gray-200 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-2">
                                <h5 className="font-medium text-gray-900">{item.title}</h5>
                                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                                  {Math.round(item.similarity_score * 100)}% match
                                </span>
                              </div>
                              <p className="text-sm text-gray-600 mb-3">{item.explanation}</p>
                              {item.code_snippet && (
                                <pre className="text-xs bg-gray-50 p-3 rounded border overflow-x-auto">
                                  <code>{item.code_snippet}</code>
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {activeSession.type === 'generate' && (
                        <div className="space-y-6">
                          <h4 className="font-medium text-gray-900">Generated Code</h4>
                          
                          {activeSession.result.solidity_code && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Solidity Implementation</h5>
                              <pre className="text-sm bg-gray-50 p-4 rounded border overflow-x-auto">
                                <code>{activeSession.result.solidity_code}</code>
                              </pre>
                            </div>
                          )}
                          
                          {activeSession.result.algorand_code && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Algorand Implementation</h5>
                              <pre className="text-sm bg-gray-50 p-4 rounded border overflow-x-auto">
                                <code>{activeSession.result.algorand_code}</code>
                              </pre>
                            </div>
                          )}
                          
                          {activeSession.result.migration_notes && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Migration Notes</h5>
                              <div className="prose prose-sm max-w-none">
                                <MarkdownRenderer content={activeSession.result.migration_notes} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {(activeSession.type === 'debug' || activeSession.type === 'architecture') && (
                        <div className="space-y-6">
                          <h4 className="font-medium text-gray-900">
                            {activeSession.type === 'debug' ? 'Debug Analysis' : 'Architecture Guidance'}
                          </h4>
                          
                          {activeSession.result.recommendations && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Recommendations</h5>
                              <div className="prose prose-sm max-w-none">
                                <MarkdownRenderer content={activeSession.result.recommendations} />
                              </div>
                            </div>
                          )}
                          
                          {activeSession.result.best_practices && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Best Practices</h5>
                              <ul className="space-y-1">
                                {activeSession.result.best_practices.map((practice: string, index: number) => (
                                  <li key={index} className="flex items-start gap-2">
                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                                    <span className="text-sm text-gray-700">{practice}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {activeSession.result.potential_issues && (
                            <div>
                              <h5 className="font-medium text-gray-800 mb-2">Potential Issues</h5>
                              <ul className="space-y-1">
                                {activeSession.result.potential_issues.map((issue: string, index: number) => (
                                  <li key={index} className="flex items-start gap-2">
                                    <Bug className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                                    <span className="text-sm text-gray-700">{issue}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : activeSession.status === 'failed' ? (
                    <div className="text-center py-12">
                      <Bug className="w-12 h-12 text-red-400 mx-auto mb-4" />
                      <h4 className="font-medium text-gray-900 mb-2">Session Failed</h4>
                      <p className="text-gray-600">There was an error processing your request. Please try again.</p>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                      <h4 className="font-medium text-gray-900 mb-2">No Results Yet</h4>
                      <p className="text-gray-600">This session hasn't produced results yet.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
                <Sparkles className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Session</h3>
                <p className="text-gray-500">Select a quick action or choose a session from your history to get started.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CopilotHub;
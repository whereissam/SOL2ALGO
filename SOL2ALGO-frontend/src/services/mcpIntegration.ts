import { getApiUrl, API_CONFIG } from '../config/api';

export interface MCPToolRequest {
  tool_name: string;
  parameters: Record<string, any>;
}

export interface MCPToolResponse {
  success: boolean;
  result?: any;
  error?: string;
}

export interface ContractPair {
  contract_type: string;
  description: string;
  solidity_file: string;
  algorand_file: string;
  similarity_score: number;
}

export interface TrainingData {
  pairs: ContractPair[];
  total_pairs: number;
  last_updated: string;
}

export class MCPIntegrationService {
  private static instance: MCPIntegrationService;

  public static getInstance(): MCPIntegrationService {
    if (!MCPIntegrationService.instance) {
      MCPIntegrationService.instance = new MCPIntegrationService();
    }
    return MCPIntegrationService.instance;
  }

  /**
   * Execute an MCP tool through the backend
   */
  async executeMCPTool(request: MCPToolRequest): Promise<MCPToolResponse> {
    try {
      // For now, simulate MCP tool execution through the backend API
      // In a real implementation, this would connect to MCP servers
      
      const response = await fetch(getApiUrl('/mcp/execute'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request)
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('MCP tool execution error:', error);
      return {
        success: false,
        error: `Failed to execute MCP tool: ${error}`
      };
    }
  }

  /**
   * Get available contract pairs for training
   */
  async getContractPairs(): Promise<TrainingData | null> {
    try {
      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.TRAINING_PAIRS));
      const data = await response.json();
      
      if (data.success && data.data) {
        // Transform the response to match our interface
        return {
          pairs: data.data.map((pairName: string, index: number) => ({
            contract_type: pairName.split(':')[0] || 'Unknown',
            description: pairName.split(':')[1] || 'Contract pair',
            solidity_file: `solidity_${index}.sol`,
            algorand_file: `algorand_${index}.py`,
            similarity_score: 0.85 + (Math.random() * 0.15) // Mock similarity score
          })),
          total_pairs: data.data.length,
          last_updated: new Date().toISOString()
        };
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching contract pairs:', error);
      return null;
    }
  }

  /**
   * Embed contract pairs for training
   */
  async embedContractPairs(): Promise<{ success: boolean; processed_pairs: number; error?: string }> {
    try {
      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.EMBED_CONTRACTS), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (data.success && data.data) {
        return {
          success: true,
          processed_pairs: data.data.processed_pairs || 0
        };
      }
      
      return {
        success: false,
        processed_pairs: 0,
        error: data.error?.message || 'Failed to embed contract pairs'
      };
    } catch (error) {
      console.error('Error embedding contract pairs:', error);
      return {
        success: false,
        processed_pairs: 0,
        error: `Network error: ${error}`
      };
    }
  }

  /**
   * Generate code using AI with enhanced context
   */
  async generateCode(
    contractType: string,
    features: string[],
    customRequirements: string,
    includeTests: boolean = true
  ): Promise<{
    solidity_code: string;
    algorand_code: string;
    migration_notes: string;
    test_code?: string;
  } | null> {
    try {
      const prompt = `Generate a ${contractType} smart contract migration with the following:
      
Features: ${features.join(', ')}
Requirements: ${customRequirements}
Include tests: ${includeTests}

Please provide:
1. Solidity implementation
2. Algorand/PyTeal implementation  
3. Migration notes
${includeTests ? '4. Test code examples' : ''}

Format the response with clear sections for each component.`;

      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.CODE_GENERATION), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: prompt })
      });

      const data = await response.json();
      
      if (data.success && data.data) {
        const summary = data.data.summary || data.data;
        const examples = data.data.examples || [];
        
        return {
          solidity_code: this.extractCodeSection(summary, 'solidity') || 
                        examples.find(e => e.title.toLowerCase().includes('solidity'))?.code ||
                        '// Solidity code will be generated here',
          algorand_code: this.extractCodeSection(summary, 'algorand|pyteal|python') ||
                        examples.find(e => e.title.toLowerCase().includes('algorand'))?.code ||
                        '# Algorand/PyTeal code will be generated here',
          migration_notes: this.extractSection(summary, 'migration|notes') || 'Migration notes will be provided.',
          test_code: includeTests ? this.extractCodeSection(summary, 'test') || '// Test code examples' : undefined
        };
      }
      
      return null;
    } catch (error) {
      console.error('Code generation error:', error);
      return null;
    }
  }

  /**
   * Get smart contract architecture guidance
   */
  async getArchitectureGuidance(
    contractType: string,
    complexity: 'simple' | 'medium' | 'complex',
    targetPlatform: 'algorand' | 'both'
  ): Promise<{
    recommendations: string;
    best_practices: string[];
    potential_issues: string[];
    resources: Array<{ title: string; url: string; }>;
  } | null> {
    try {
      const query = `Provide architecture guidance for migrating a ${contractType} smart contract to ${targetPlatform}. 
      Complexity level: ${complexity}.
      
      Please include:
      1. Architecture recommendations
      2. Best practices specific to the target platform
      3. Potential issues and how to avoid them
      4. Recommended resources and documentation`;

      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.RAG_QUERY), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit: 5 })
      });

      const data = await response.json();
      
      if (data.success && data.data) {
        const content = data.data;
        
        return {
          recommendations: this.extractSection(content, 'recommendation|architecture') || content,
          best_practices: this.extractList(content, 'best practice|practices') || [
            'Follow platform-specific patterns',
            'Optimize for gas/compute costs',
            'Implement proper access controls',
            'Add comprehensive testing'
          ],
          potential_issues: this.extractList(content, 'issue|problem|concern') || [
            'State management differences',
            'Gas optimization challenges',
            'Cross-platform compatibility'
          ],
          resources: this.extractLinks(content) || [
            { title: 'Algorand Developer Portal', url: 'https://developer.algorand.org/' },
            { title: 'Migration Best Practices', url: '#migration-guides' }
          ]
        };
      }
      
      return null;
    } catch (error) {
      console.error('Architecture guidance error:', error);
      return null;
    }
  }

  /**
   * Search for similar contracts and patterns
   */
  async searchSimilarContracts(
    codeSnippet: string,
    platform: 'solidity' | 'algorand' | 'both'
  ): Promise<Array<{
    title: string;
    similarity_score: number;
    code_snippet: string;
    explanation: string;
  }> | null> {
    try {
      const query = `Find similar contract patterns to this ${platform} code:

\`\`\`${platform}
${codeSnippet}
\`\`\`

Please provide similar patterns, examples, and explanations.`;

      const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.SEMANTIC_SEARCH), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          query, 
          limit: 5,
          score_threshold: 0.7
        })
      });

      const data = await response.json();
      
      if (data.success && data.data) {
        return data.data.map((result: any, index: number) => ({
          title: result.payload?.title || `Similar Pattern ${index + 1}`,
          similarity_score: result.score || 0.8,
          code_snippet: result.payload?.code || result.payload?.content?.substring(0, 200) || 'Code example not available',
          explanation: result.payload?.description || 'Similar contract pattern found in knowledge base'
        }));
      }
      
      return null;
    } catch (error) {
      console.error('Similar contracts search error:', error);
      return null;
    }
  }

  // Helper methods for parsing AI responses
  private extractCodeSection(content: string, language: string): string | null {
    const regex = new RegExp(`\`\`\`(?:${language})?([\\s\\S]*?)\`\`\``, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : null;
  }

  private extractSection(content: string, sectionName: string): string | null {
    const regex = new RegExp(`(?:${sectionName})[:\\s]*(.*?)(?=\\n\\n|\\n[A-Z]|$)`, 'is');
    const match = content.match(regex);
    return match ? match[1].trim() : null;
  }

  private extractList(content: string, listName: string): string[] | null {
    const sectionContent = this.extractSection(content, listName);
    if (!sectionContent) return null;
    
    return sectionContent
      .split('\n')
      .filter(line => line.trim().match(/^[-•*]\s+/) || line.trim().match(/^\d+\.\s+/))
      .map(line => line.replace(/^[-•*\d.]\s*/, '').trim())
      .filter(Boolean);
  }

  private extractLinks(content: string): Array<{ title: string; url: string; }> | null {
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    const links: Array<{ title: string; url: string; }> = [];
    let match;
    
    while ((match = linkRegex.exec(content)) !== null) {
      links.push({
        title: match[1],
        url: match[2]
      });
    }
    
    return links.length > 0 ? links : null;
  }
}

export default MCPIntegrationService;
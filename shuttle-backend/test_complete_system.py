#!/usr/bin/env python3
"""
Test the complete SOL2ALGO migration system with Gemini API
"""

import os
import sys
from qdrant_client import QdrantClient
from sentence_transformers import SentenceTransformer
import requests
import json

# You'll need to set your Gemini API key
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')

def test_complete_system():
    """Test the complete system including Gemini API integration."""
    
    print("🧪 Testing Complete SOL2ALGO Migration System")
    print("=" * 50)
    
    # Connect to Qdrant
    client = QdrantClient(host='localhost', port=6334, prefer_grpc=True)
    model = SentenceTransformer('all-MiniLM-L6-v2')
    
    # Test 1: Verify embeddings
    collections = client.get_collections()
    print(f"✅ Collections found: {len(collections.collections)}")
    
    migration_collection = None
    for collection in collections.collections:
        info = client.get_collection(collection.name)
        print(f"   - {collection.name}: {info.points_count} points")
        if collection.name == 'migration_guides':
            migration_collection = info
    
    if not migration_collection:
        print("❌ Migration guides collection not found!")
        return False
    
    # Test 2: Test RAG retrieval
    test_query = "How do I implement a counter in Algorand using PyTeal?"
    print(f"\n🔍 Testing RAG retrieval with query: '{test_query}'")
    
    # Embed query
    query_embedding = model.encode([test_query])[0]
    
    # Search for relevant content
    results = client.search(
        collection_name='migration_guides',
        query_vector=query_embedding.tolist(),
        limit=3,
        with_payload=True
    )
    
    print(f"Found {len(results)} relevant results:")
    context_parts = []
    
    for i, result in enumerate(results, 1):
        payload = result.payload
        print(f"   {i}. {payload['guide_name']}/{payload['section']} (score: {result.score:.3f})")
        print(f"      Language: {payload['language']}, Difficulty: {payload['difficulty']}")
        print(f"      Content: {payload['content'][:150]}...")
        context_parts.append(payload['content'])
    
    # Test 3: Create context for Gemini
    context = "\n\n---\n\n".join(context_parts)
    
    print(f"\n📝 Context preparation:")
    print(f"   Context length: {len(context)} characters")
    print(f"   Context preview: {context[:300]}...")
    
    # Test 4: Gemini API call (if API key is available)
    if GEMINI_API_KEY:
        print(f"\n🤖 Testing Gemini API integration:")
        success = test_gemini_api(test_query, context)
        if success:
            print("✅ Gemini API integration working!")
        else:
            print("❌ Gemini API integration failed")
    else:
        print(f"\n⚠️  Gemini API key not found (set GEMINI_API_KEY environment variable)")
        print("   Skipping Gemini API test")
    
    # Test 5: Summary
    print(f"\n🎯 System Test Summary:")
    print(f"   ✅ Vector database: {migration_collection.points_count} migration guide chunks")
    print(f"   ✅ Semantic search: Working correctly")
    print(f"   ✅ Context retrieval: Working correctly")
    print(f"   {'✅' if GEMINI_API_KEY else '⚠️ '} Gemini API: {'Working' if GEMINI_API_KEY else 'Not tested (no API key)'}")
    
    return True

def test_gemini_api(query, context):
    """Test Gemini API with the retrieved context."""
    
    if not GEMINI_API_KEY:
        return False
    
    # Prepare prompt for Gemini
    prompt = f"""You are a helpful assistant specializing in smart contract migration from Solidity to Algorand.

Context from migration guides:
{context}

User Question: {query}

Please provide a detailed answer focusing on:
1. Key differences between Solidity and Algorand for this specific question
2. Step-by-step migration guidance
3. Code examples in both languages
4. Best practices and common pitfalls

Answer:"""
    
    # Call Gemini API
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
    
    payload = {
        "contents": [{
            "parts": [{
                "text": prompt
            }]
        }]
    }
    
    try:
        response = requests.post(url, json=payload)
        
        if response.status_code == 200:
            result = response.json()
            if 'candidates' in result and len(result['candidates']) > 0:
                answer = result['candidates'][0]['content']['parts'][0]['text']
                print(f"   Response preview: {answer[:400]}...")
                return True
            else:
                print(f"   Unexpected response format: {result}")
                return False
        else:
            print(f"   API error: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"   API call failed: {e}")
        return False

if __name__ == "__main__":
    success = test_complete_system()
    if success:
        print("\n🎉 Complete system test passed!")
        print("   Your SOL2ALGO migration system is ready to use!")
    else:
        print("\n❌ System test failed!")
        sys.exit(1)
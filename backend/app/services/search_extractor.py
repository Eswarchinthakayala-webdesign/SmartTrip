import requests
from bs4 import BeautifulSoup
import json
from langchain_core.messages import SystemMessage, HumanMessage
import asyncio

async def google_flights_and_extract(origin: str, destination: str, date: str, schema_prompt: str, llm) -> str:
    url = f"https://www.google.com/travel/flights?q=Flights+from+{origin}+to+{destination}+on+{date}"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
    }
    try:
        resp = requests.get(url, headers=headers, timeout=10)
        soup = BeautifulSoup(resp.text, 'html.parser')
        text_content = soup.get_text('\n', strip=True)
        search_context = text_content[:30000]
        if len(search_context) < 500:
             search_context = "No live search results found."

        prompt = f"""
        You are a travel data extractor.
        Review the following raw text from Google Flights for the search "{origin} to {destination} on {date}".
        
        {search_context}
        
        {schema_prompt}
        """
        
        res = await llm.ainvoke([HumanMessage(content=prompt)])
        return res.content
    except Exception as e:
        return f"Error fetching real data: {str(e)}"

async def web_search_and_extract(query: str, schema_prompt: str, llm) -> str:
    url = f"https://www.bing.com/search?q={query.replace(' ', '+')}"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
    }
    try:
        resp = requests.get(url, headers=headers, timeout=10)
        soup = BeautifulSoup(resp.text, 'html.parser')
        snippets = []
        for li in soup.find_all('li', class_='b_algo'):
            title = li.find('h2')
            snippet = li.find('div', class_='b_caption') or li.find('p')
            if title and snippet:
                snippets.append(f"Title: {title.text.strip()}\nSnippet: {snippet.text.strip()}")
        
        search_context = "\n\n".join(snippets[:8])
        if not search_context:
            search_context = "No live search results found."
            
        prompt = f"""
        You are a travel data extractor.
        Review the following live web search results for the query: "{query}"
        
        {search_context}
        
        {schema_prompt}
        """
        
        res = await llm.ainvoke([HumanMessage(content=prompt)])
        return res.content
    except Exception as e:
         return f"Error fetching real data: {str(e)}"

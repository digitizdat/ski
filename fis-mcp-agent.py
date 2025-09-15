#!/usr/bin/env python3
"""
FIS World Cup Course Data MCP Agent
Queries the FIS-Ski.com database to extract real course specifications
for authentic ski racing game course generation.
"""

import asyncio
import json
import re
from typing import Dict, List, Optional, Any
from urllib.parse import urljoin, urlparse, parse_qs
import aiohttp
from bs4 import BeautifulSoup
from mcp.server import Server
from mcp.types import Resource, Tool, TextContent
import mcp.server.stdio

# FIS Database URLs
FIS_BASE_URL = "https://www.fis-ski.com"
FIS_CALENDAR_URL = f"{FIS_BASE_URL}/DB/alpine-skiing/calendar-results.html"
FIS_EVENT_DETAILS_URL = f"{FIS_BASE_URL}/DB/general/event-details.html"
FIS_RESULTS_URL = f"{FIS_BASE_URL}/DB/general/results.html"

# Discipline codes
DISCIPLINE_CODES = {
    "downhill": "DH",
    "super_g": "SG", 
    "giant_slalom": "GS",
    "slalom": "SL",
    "all": ""
}

class FISCourseAgent:
    def __init__(self):
        self.session = None
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession()
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def search_world_cup_events(self, discipline: str = "all", venue: str = "", 
                                    season: str = "2025") -> List[Dict[str, Any]]:
        """Search for World Cup events by discipline and venue."""
        discipline_code = DISCIPLINE_CODES.get(discipline.lower(), "")
        
        params = {
            "eventselection": "",
            "place": venue,
            "sectorcode": "AL",  # Alpine
            "seasoncode": season,
            "categorycode": "WC",  # World Cup
            "disciplinecode": discipline_code,
            "gendercode": "",
            "racedate": "",
            "racecodex": "",
            "nationcode": "",
            "seasonmonth": f"X-{season}",
            "saveselection": "-1",
            "seasonselection": ""
        }
        
        async with self.session.get(FIS_CALENDAR_URL, params=params) as response:
            html = await response.text()
            
        soup = BeautifulSoup(html, 'html.parser')
        events = []
        
        # Parse event table
        event_rows = soup.find_all('tr', class_=['g-row-odd', 'g-row-even'])
        
        for row in event_rows:
            cells = row.find_all('td')
            if len(cells) >= 6:
                event_link = cells[1].find('a')
                if event_link:
                    event_id = self._extract_event_id(event_link.get('href', ''))
                    events.append({
                        'date': cells[0].get_text(strip=True),
                        'venue': cells[1].get_text(strip=True),
                        'discipline': cells[2].get_text(strip=True),
                        'category': cells[3].get_text(strip=True),
                        'gender': cells[4].get_text(strip=True),
                        'event_id': event_id,
                        'event_url': urljoin(FIS_BASE_URL, event_link.get('href', ''))
                    })
        
        return events
    
    async def get_event_races(self, event_id: str, season: str = "2025") -> List[Dict[str, Any]]:
        """Get all races for a specific event."""
        params = {
            "sectorcode": "AL",
            "eventid": event_id,
            "seasoncode": season
        }
        
        async with self.session.get(FIS_EVENT_DETAILS_URL, params=params) as response:
            html = await response.text()
            
        soup = BeautifulSoup(html, 'html.parser')
        races = []
        
        # Find race table
        race_table = soup.find('table', class_='g-sm')
        if race_table:
            race_rows = race_table.find_all('tr')[1:]  # Skip header
            
            for row in race_rows:
                cells = row.find_all('td')
                if len(cells) >= 4:
                    race_link = cells[0].find('a')
                    if race_link:
                        race_id = self._extract_race_id(race_link.get('href', ''))
                        races.append({
                            'discipline': cells[0].get_text(strip=True),
                            'gender': cells[1].get_text(strip=True),
                            'date': cells[2].get_text(strip=True),
                            'status': cells[3].get_text(strip=True),
                            'race_id': race_id,
                            'race_url': urljoin(FIS_BASE_URL, race_link.get('href', ''))
                        })
        
        return races
    
    async def get_course_specifications(self, race_id: str, season: str = "2025") -> Dict[str, Any]:
        """Extract detailed course specifications from a race results page."""
        params = {
            "sectorcode": "AL",
            "raceid": race_id,
            "seasoncode": season
        }
        
        race_url = f"{FIS_RESULTS_URL}?sectorcode=AL&raceid={race_id}#more"
        
        async with self.session.get(race_url) as response:
            html = await response.text()
            
        soup = BeautifulSoup(html, 'html.parser')
        course_data = {}
        
        # Extract course information from the "more" section
        more_section = soup.find('div', id='more') or soup.find('a', {'name': 'more'})
        
        if more_section:
            # Look for course data in various formats
            course_info = more_section.find_next('table') or more_section.find_next('div')
            
            if course_info:
                text = course_info.get_text()
                
                # Extract numerical data using regex patterns
                patterns = {
                    'start_altitude': r'Start.*?(\d{3,4})\s*m',
                    'finish_altitude': r'Finish.*?(\d{3,4})\s*m', 
                    'vertical_drop': r'(?:Vertical|Drop).*?(\d{2,4})\s*m',
                    'course_length': r'(?:Length|Distance).*?(\d{3,5})\s*m',
                    'gates': r'Gates.*?(\d{1,3})',
                    'turning_gates': r'Turning.*?Gates.*?(\d{1,3})',
                    'start_time': r'Start.*?(\d{1,2}:\d{2})',
                }
                
                for key, pattern in patterns.items():
                    match = re.search(pattern, text, re.IGNORECASE)
                    if match:
                        try:
                            course_data[key] = int(match.group(1)) if key != 'start_time' else match.group(1)
                        except ValueError:
                            course_data[key] = match.group(1)
        
        # Also extract from main race info table
        race_info_table = soup.find('table', class_='g-sm')
        if race_info_table:
            rows = race_info_table.find_all('tr')
            for row in rows:
                cells = row.find_all('td')
                if len(cells) >= 2:
                    label = cells[0].get_text(strip=True).lower()
                    value = cells[1].get_text(strip=True)
                    
                    if 'weather' in label:
                        course_data['weather'] = value
                    elif 'snow' in label:
                        course_data['snow_condition'] = value
                    elif 'temperature' in label:
                        course_data['temperature'] = value
        
        return course_data
    
    def _extract_event_id(self, url: str) -> str:
        """Extract event ID from FIS URL."""
        parsed = urlparse(url)
        params = parse_qs(parsed.query)
        return params.get('eventid', [''])[0]
    
    def _extract_race_id(self, url: str) -> str:
        """Extract race ID from FIS URL."""
        parsed = urlparse(url)
        params = parse_qs(parsed.query)
        return params.get('raceid', [''])[0]

# MCP Server Setup
app = Server("fis-course-agent")

@app.list_resources()
async def list_resources() -> List[Resource]:
    """List available FIS course data resources."""
    return [
        Resource(
            uri="fis://world-cup/events",
            name="FIS World Cup Events",
            description="Search and retrieve World Cup alpine skiing events",
            mimeType="application/json"
        ),
        Resource(
            uri="fis://world-cup/courses",
            name="FIS Course Specifications", 
            description="Detailed course specifications from actual World Cup races",
            mimeType="application/json"
        )
    ]

@app.read_resource()
async def read_resource(uri: str) -> str:
    """Read FIS course data resources."""
    if uri == "fis://world-cup/events":
        return json.dumps({
            "description": "Use search_world_cup_events tool to find events by discipline and venue",
            "disciplines": list(DISCIPLINE_CODES.keys()),
            "example_venues": ["Beaver Creek", "Kitzbühel", "Wengen", "Val Gardena"]
        })
    elif uri == "fis://world-cup/courses":
        return json.dumps({
            "description": "Use get_course_specifications tool to extract detailed course data",
            "data_fields": [
                "start_altitude", "finish_altitude", "vertical_drop", 
                "course_length", "gates", "weather", "snow_condition"
            ]
        })
    else:
        raise ValueError(f"Unknown resource: {uri}")

@app.list_tools()
async def list_tools() -> List[Tool]:
    """List available FIS course query tools."""
    return [
        Tool(
            name="search_world_cup_events",
            description="Search for World Cup alpine skiing events by discipline and venue",
            inputSchema={
                "type": "object",
                "properties": {
                    "discipline": {
                        "type": "string",
                        "enum": ["downhill", "super_g", "giant_slalom", "slalom", "all"],
                        "description": "Ski discipline to search for"
                    },
                    "venue": {
                        "type": "string", 
                        "description": "Venue name (e.g. 'Beaver Creek', 'Kitzbühel')"
                    },
                    "season": {
                        "type": "string",
                        "description": "Season year (e.g. '2025', '2024')",
                        "default": "2025"
                    }
                },
                "required": []
            }
        ),
        Tool(
            name="get_event_races",
            description="Get all races for a specific World Cup event",
            inputSchema={
                "type": "object",
                "properties": {
                    "event_id": {
                        "type": "string",
                        "description": "FIS event ID from search results"
                    },
                    "season": {
                        "type": "string", 
                        "description": "Season year",
                        "default": "2025"
                    }
                },
                "required": ["event_id"]
            }
        ),
        Tool(
            name="get_course_specifications",
            description="Extract detailed course specifications from a race",
            inputSchema={
                "type": "object",
                "properties": {
                    "race_id": {
                        "type": "string",
                        "description": "FIS race ID from event races"
                    },
                    "season": {
                        "type": "string",
                        "description": "Season year", 
                        "default": "2025"
                    }
                },
                "required": ["race_id"]
            }
        )
    ]

@app.call_tool()
async def call_tool(name: str, arguments: Dict[str, Any]) -> List[TextContent]:
    """Execute FIS course query tools."""
    async with FISCourseAgent() as agent:
        if name == "search_world_cup_events":
            discipline = arguments.get("discipline", "all")
            venue = arguments.get("venue", "")
            season = arguments.get("season", "2025")
            
            events = await agent.search_world_cup_events(discipline, venue, season)
            return [TextContent(
                type="text",
                text=json.dumps(events, indent=2)
            )]
            
        elif name == "get_event_races":
            event_id = arguments["event_id"]
            season = arguments.get("season", "2025")
            
            races = await agent.get_event_races(event_id, season)
            return [TextContent(
                type="text", 
                text=json.dumps(races, indent=2)
            )]
            
        elif name == "get_course_specifications":
            race_id = arguments["race_id"]
            season = arguments.get("season", "2025")
            
            course_specs = await agent.get_course_specifications(race_id, season)
            return [TextContent(
                type="text",
                text=json.dumps(course_specs, indent=2)
            )]
        
        else:
            raise ValueError(f"Unknown tool: {name}")

async def main():
    """Run the FIS Course MCP Agent."""
    async with mcp.server.stdio.stdio_server() as (read_stream, write_stream):
        await app.run(
            read_stream,
            write_stream,
            app.create_initialization_options()
        )

if __name__ == "__main__":
    asyncio.run(main())

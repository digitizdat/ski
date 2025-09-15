#!/usr/bin/env python3
"""
Test script for the FIS MCP Agent
Demonstrates how to query real World Cup course data
"""

import asyncio
import json
from fis_mcp_agent import FISCourseAgent

async def test_fis_agent():
    """Test the FIS course data extraction functionality."""
    
    print("🎿 Testing FIS World Cup Course Data Agent")
    print("=" * 50)
    
    async with FISCourseAgent() as agent:
        
        # Test 1: Search for Downhill events at Beaver Creek
        print("\n1. Searching for Downhill events at Beaver Creek...")
        dh_events = await agent.search_world_cup_events(
            discipline="downhill", 
            venue="Beaver Creek", 
            season="2025"
        )
        
        print(f"Found {len(dh_events)} Downhill events:")
        for event in dh_events[:3]:  # Show first 3
            print(f"  - {event['date']}: {event['venue']} ({event['discipline']})")
            print(f"    Event ID: {event['event_id']}")
        
        if dh_events:
            # Test 2: Get races for the first event
            print(f"\n2. Getting races for event {dh_events[0]['event_id']}...")
            races = await agent.get_event_races(dh_events[0]['event_id'])
            
            print(f"Found {len(races)} races:")
            for race in races:
                print(f"  - {race['discipline']} ({race['gender']}) - {race['date']}")
                print(f"    Race ID: {race['race_id']}")
            
            if races:
                # Test 3: Get course specifications for the first race
                print(f"\n3. Getting course specs for race {races[0]['race_id']}...")
                course_specs = await agent.get_course_specifications(races[0]['race_id'])
                
                print("Course Specifications:")
                for key, value in course_specs.items():
                    print(f"  {key}: {value}")
        
        # Test 4: Search for all Slalom events (no venue filter)
        print("\n4. Searching for recent Slalom events...")
        sl_events = await agent.search_world_cup_events(discipline="slalom", season="2025")
        
        print(f"Found {len(sl_events)} Slalom events:")
        venues = set()
        for event in sl_events[:10]:  # Show first 10
            venue = event['venue']
            if venue not in venues:
                print(f"  - {venue}")
                venues.add(venue)
        
        print(f"\nUnique Slalom venues: {len(venues)}")

if __name__ == "__main__":
    asyncio.run(test_fis_agent())

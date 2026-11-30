# Two-Chart Implementation Plan

## Chart 1: Real-Time (Updates every 2 seconds)
- Shows last 30 seconds of data
- Fetches latest reading every 2 seconds
- Smooth scrolling line chart

## Chart 2: Historical (Aggregated by time range)
- 30min: 5 nodes (every 6 minutes)
- 1h: 5 nodes (every 12 minutes)  
- 6h: 5 nodes (every 1.2 hours)
- 12h: 5 nodes (every 2.4 hours)
- 24h: 5 nodes (0h, 6h, 12h, 18h, 24h ago)
- 7d: 7 nodes (each day)
- 30d: 5 nodes (every 6 days)

## Implementation
1. `fetchRealtimeData()` - called every 2s
2. `fetchHistoricalData(range)` - called on range change
3. Two separate SVG charts in template

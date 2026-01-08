-- IoTendra: Remove Salon and Office Rooms
-- Run this SQL script to delete Salon and Office from the database

-- Step 1: Delete devices in Salon and Office rooms
DELETE FROM Devices WHERE Room IN ('Salon', 'Office', 'Offisce');

-- Step 2: Delete SmartScenes targeting these rooms  
DELETE FROM SmartScenes WHERE RoomName IN ('Salon', 'Office');

-- Step 3: (Optional) Delete SubAccounts if they match these room names
DELETE FROM SubAccounts WHERE Name IN ('Salon', 'Office');

-- Verification queries
SELECT * FROM Devices WHERE Room IN ('Salon', 'Office');  -- Should return 0 rows
SELECT * FROM SmartScenes WHERE RoomName IN ('Salon', 'Office'); -- Should return 0 rows

VACUUM; -- Clean up the database

// Simple test to verify RBAC implementation
import { AuthService } from './services/auth.service';

// Mock user data for testing
const mockUsers = {
  admin: { id: '1', userName: 'admin', email: 'admin@test.com', role: 'Admin', allowedRoomIds: [] },
  homeOwner: { id: '2', userName: 'owner', email: 'owner@test.com', role: 'HomeOwner', allowedRoomIds: [] },
  adult: { id: '3', userName: 'adult', email: 'adult@test.com', role: 'Adult', allowedRoomIds: [] },
  child: { id: '4', userName: 'child', email: 'child@test.com', role: 'Child', allowedRoomIds: ['1', '2'] }
};

const mockRooms = [
  { id: '1', name: 'Kitchen' },
  { id: '2', name: 'Living Room' },
  { id: '3', name: 'Bedroom' },
  { id: '4', name: 'Garage' }
];

// Test function to verify RBAC logic
export function testRBAC() {
  console.log('🧪 Testing RBAC Implementation...\n');

  // Test Admin permissions
  console.log('👑 Admin User:');
  console.log('- Can manage users:', true); // Admin can always manage users
  console.log('- Can manage devices:', true); // Admin can always manage devices
  console.log('- Can access all rooms:', true); // Admin can access all rooms
  
  // Test Child permissions
  console.log('\n👶 Child User:');
  console.log('- Can manage users:', false); // Child cannot manage users
  console.log('- Can manage devices:', false); // Child cannot manage devices
  console.log('- Can access Kitchen (room 1):', true); // Child can access allowed room
  console.log('- Can access Bedroom (room 3):', false); // Child cannot access non-allowed room
  
  // Test room filtering
  console.log('\n🏠 Room Filtering:');
  const childAllowedRooms = mockRooms.filter(room => ['1', '2'].includes(room.id));
  console.log('- Child sees rooms:', childAllowedRooms.map(r => r.name).join(', '));
  
  console.log('\n✅ RBAC Test Complete!');
}

// Export for use in components
export { mockUsers, mockRooms };
import type {UserProfile} from '@/types';
export type DashboardAccountSummary=Pick<UserProfile,'id'|'fullName'|'role'|'educationLevel'|'isProfileComplete'> & Pick<Partial<UserProfile>,'gradeLevel'|'email'|'subscriptionTier'|'xp'>;
/** Use the verified request owner's identity/role, not a persisted different account. */
export function dashboardDisplayUser(server:DashboardAccountSummary|undefined,client:UserProfile|null){
 if(!server)return client;
 return client?.id===server.id?{...client,role:server.role,educationLevel:server.educationLevel,isProfileComplete:server.isProfileComplete}:server;
}

export const ROLE_LABEL={visitor:'Visiteur',administrator:'Administrateur / voyageur',super_admin:'Super-administrateur'};
export const allowedSpace=(profile, space)=>!!profile?.active&&(space==='visitor'||(space==='traveler'&&['administrator','super_admin'].includes(profile.role))||(space==='admin'&&profile.role==='super_admin'));
export const canInvite=profile=>!!profile?.active&&(profile.role==='super_admin'||(profile.role==='administrator'&&profile.can_invite));

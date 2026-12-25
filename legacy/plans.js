/* Proposed plans, for testing with customers. Nothing is charged: billing is off and every feature in the workspace is open.
   When billing is approved, the server must decide access from the existing FYNX membership check, never from this file. */
(function (root) {
  'use strict';
  const PLANS = [
    { id: 'free', name: 'Free', year: 0, gives: ['basicInventory', 'basicGuide', 'introRehearsal'], contacts: 1 },
    { id: 'individual', name: 'Individual', year: 59.99, gives: ['basicInventory', 'basicGuide', 'introRehearsal', 'fullInventory', 'reminders', 'cryptoTools', 'documents'], contacts: 1 },
    { id: 'family', name: 'Family', year: 119.99, gives: ['basicInventory', 'basicGuide', 'introRehearsal', 'fullInventory', 'reminders', 'cryptoTools', 'documents', 'familyPortal', 'emergencyPlan', 'guidedRehearsal'], contacts: 20 },
    { id: 'private', name: 'Private', year: 299.99, gives: ['basicInventory', 'basicGuide', 'introRehearsal', 'fullInventory', 'reminders', 'cryptoTools', 'documents', 'familyPortal', 'emergencyPlan', 'guidedRehearsal', 'business', 'professionals'], contacts: 100 }
  ];
  /* An expired plan can never block these. */
  const NEVER_LOCKED = ['basicGuide', 'viewExistingGuide', 'exportPlan', 'deletePlan'];
  const BILLING = false;
  const allows = (planId, feature) => NEVER_LOCKED.includes(feature) || !!PLANS.find(p => p.id === planId)?.gives.includes(feature);
  const api = { PLANS, NEVER_LOCKED, BILLING, allows };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FynxLegacyPlans = api;
})(typeof self !== 'undefined' ? self : this);

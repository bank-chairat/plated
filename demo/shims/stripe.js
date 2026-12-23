export const startCheckoutSession = async () => ({ error: 'Please try again later.' });
export const openCustomerPortal = async () => ({ error: 'Please try again later.' });
export const startUpdatePaymentMethodSession = async () => ({ error: 'Please try again later.' });
export const finalizeUpdatedPaymentMethod = async () => ({ error: 'Please try again later.' });
// the subscription lives on the pretend profile
import { tables, ME } from '../data.js';
const me = () => tables.profiles.find((p) => p.id === ME), ends = new Date(Date.now() + 30 * 864e5);
const set = (cancel_at) => { me().cancel_at = cancel_at; dispatchEvent(new Event('fresh-data')); };
export const getSubscriptionDetails = async () => ({ currentPeriodEnd: Math.floor(ends / 1000), cancelAtPeriodEnd: Boolean(me().cancel_at), paymentMethod: null });
export const cancelSubscription = async () => set(ends.toISOString());
export const resumeSubscription = async () => set(null);

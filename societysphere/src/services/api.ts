/** Screens call these. Each one asks the server, which checks permission and saves to the database. */
import type { Collection, Role, Row, User } from '../types';
import { complaintRecipients } from '../utils/reminders';
import { rpc } from './client';

export { complaintRecipients };

export const create = (collection: Collection, data: Record<string, unknown>) => rpc<Row>('create', collection, data);
export const update = (collection: Collection, id: string, patch: Record<string, unknown>) => rpc('update', collection, id, patch);
export const remove = (collection: Collection, id: string) => rpc('remove', collection, id);
export const generateBills = () => rpc<number>('generateBills');
export const sendPaymentReminder = (flatId: string) => rpc('sendPaymentReminder', flatId);
export const submitPayment = (bill: Row, mode: string, reference: string, proof?: string, paidOn?: string, note?: string) => rpc('submitPayment', bill.id, mode, reference, proof, paidOn, note);
export const reviewPayment = (payment: Row, approve: boolean) => rpc('reviewPayment', payment.id, approve);
export const setComplaintStatus = (row: Row, status: string, patch: Record<string, unknown> = {}, _by?: Role) => rpc('setComplaintStatus', row.id, status, patch);
export const addComplaintUpdate = (row: Row, note: string, _by?: Role) => rpc('addComplaintUpdate', row.id, note);
export const raiseComplaint = (data: Record<string, unknown>) => rpc<Row>('raiseComplaint', data);
export const forwardComplaint = (row: Row) => rpc('forwardComplaint', row.id);
export const sendVisitor = (data: Record<string, unknown>) => rpc<Row>('sendVisitor', data);
export const answerVisitor = (row: Row, allow: boolean) => rpc('answerVisitor', row.id, allow);
export const reviewUser = (row: Row, approve: boolean, remark?: string) => rpc('reviewUser', row.id, approve, remark);
export const reviewBooking = (row: Row, approve: boolean, remark?: string) => rpc('reviewBooking', row.id, approve, remark);
export const reviewDocument = (row: Row, approve: boolean, remark?: string) => rpc('reviewDocument', row.id, approve, remark);
export const vote = (pollId: string, _voter: Pick<User, 'role' | 'flatId'>, option: number) => rpc('vote', pollId, option);
export const remindComplaint = (key: string, _user: Pick<User, 'role' | 'flatId'>, title?: Row['title']) => rpc('remindComplaint', key, title);
export const changePassword = (current: string, next: string) => rpc('changePassword', current, next);
export const resetPassword = (userId: string, next: string) => rpc('resetPassword', userId, next);

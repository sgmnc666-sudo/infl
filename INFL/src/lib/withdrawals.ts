import 'server-only';
import {database} from './data';
import {bankKey,decryptBank,encryptBank} from './bank-crypto';
import type {accountInput} from './withdrawal-validation';
export type BankSummary={bank_name:string;account_last4:string;holder_mask:string;revision:number};
export type Withdrawal={id:string;owner_subject:string;amount:number;bank_name:string;account_last4:string;holder_mask:string;status:string;revision:number;approved_by:string|null;approved_at:string|null;resolved_at:string|null;rejection_reason:string|null;paid_amount_krw:number|null;created_at:string};
export function withdrawalsEnabled(){
  if(process.env.INFL_WITHDRAWAL_ENABLED!=='1')return false;
  try{bankKey(process.env.INFL_BANK_ENCRYPTION_KEY);return true;}catch{return false;}
}
export async function getBank(subject:string){
  const db=database();if(!db)return null;
  const rows=await db`SELECT bank_name,account_last4,holder_mask,revision FROM infl_bank_accounts WHERE owner_subject=${subject}`;
  return (rows[0] as BankSummary|undefined)??null;
}
export async function saveBank(subject:string,account:NonNullable<ReturnType<typeof accountInput>>){
  if(!withdrawalsEnabled())return false;
  const db=database();if(!db)return false;
  const cipher=encryptBank(subject,account.account,account.holder,process.env.INFL_BANK_ENCRYPTION_KEY);
  const rows=await db`INSERT INTO infl_bank_accounts(owner_subject,bank_name,account_last4,holder_mask,encrypted_account)
    VALUES(${subject},${account.bank},${account.last4},${account.holderMask},${cipher})
    ON CONFLICT(owner_subject) DO UPDATE SET bank_name=excluded.bank_name,account_last4=excluded.account_last4,
      holder_mask=excluded.holder_mask,encrypted_account=excluded.encrypted_account,revision=infl_bank_accounts.revision+1,updated_at=now()
    RETURNING revision`;
  return rows.length===1;
}
export async function requestWithdrawal(id:string,subject:string,amount:number,revision:number){
  if(!withdrawalsEnabled())return false;
  const db=database();if(!db)return false;
  // Do not reserve points against an account that cannot be decrypted with the configured key.
  const bank=await db`SELECT encrypted_account FROM infl_bank_accounts WHERE owner_subject=${subject} AND revision=${revision}`;
  if(!bank[0])return false;
  decryptBank(subject,bank[0].encrypted_account,process.env.INFL_BANK_ENCRYPTION_KEY);
  const rows=await db`SELECT infl_request_withdrawal(${id}::uuid,${subject},${amount},${revision}) AS ok`;
  return rows[0]?.ok===true;
}
export async function myWithdrawals(subject:string,page:number){
  const db=database();if(!db)return null;
  return await db`SELECT id,owner_subject,amount,bank_name,account_last4,holder_mask,status,revision,approved_by,approved_at,resolved_at,rejection_reason,paid_amount_krw,created_at
    FROM infl_withdrawals WHERE owner_subject=${subject} ORDER BY created_at DESC,id LIMIT 31 OFFSET ${(page-1)*30}` as Withdrawal[];
}
export async function withdrawalQueue(status:string,page:number){
  const db=database();if(!db)return null;
  return await db`SELECT id,owner_subject,amount,bank_name,account_last4,holder_mask,status,revision,approved_by,approved_at,resolved_at,rejection_reason,paid_amount_krw,created_at
    FROM infl_withdrawals WHERE status=${status} ORDER BY created_at DESC,id LIMIT 31 OFFSET ${(page-1)*30}` as Withdrawal[];
}
export async function decideWithdrawal(id:string,revision:number,actor:string,action:string,note:string,reference:string|null,paid:number|null,confirmed:boolean){
  const db=database();if(!db)return false;
  const rows=await db`SELECT infl_decide_withdrawal(${id}::uuid,${revision},${actor},${action},${note},${reference},${paid},${confirmed}) AS ok`;
  return rows[0]?.ok===true;
}
export async function revealAccount(id:string,actor:string){
  const db=database();if(!db)return null;
  const rows=await db`WITH access AS (
      INSERT INTO infl_withdrawal_access_log(withdrawal_id,actor_subject)
      SELECT id,${actor} FROM infl_withdrawals WHERE id=${id} AND status='approved' AND approved_by=${actor} RETURNING withdrawal_id
    ) SELECT w.owner_subject,w.bank_name,w.encrypted_account,w.amount FROM infl_withdrawals w JOIN access a ON a.withdrawal_id=w.id`;
  if(!rows[0])return null;
  const row=rows[0],info=decryptBank(row.owner_subject,row.encrypted_account,process.env.INFL_BANK_ENCRYPTION_KEY);
  return {...info,bank:row.bank_name,amount:row.amount};
}

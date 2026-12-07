import { Router, type Request, type Response } from "express";
import { randomInt, randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { SESSION_COOKIE, isValidSessionId, SESSION_COOKIE_MAX_AGE_MS } from "../platform/session";
import { INITIAL_SHARED_BALANCE_CENTS } from "../platform/wallet";
import { CLUBS,makeDraw,makePairDraw,MATH_VERSION,V1_MATH_VERSION,V2_MATH_VERSION,V3_MATH_VERSION,V4_MATH_VERSION,V5_MATH_VERSION,PAYTABLE,SYMBOL_WEIGHTS,CUP_TICKETS,PAIR_COPY,THIRD_REPEAT_WEIGHT_FACTOR } from "../../../cascade-8/src/goal-rush/engine";
import { BETS,beginRound,finishBonus,roundCost,BONUS_PRICE_MULTIPLIER,PURCHASE_PRICES,RANDOM_FS_WEIGHTS,isPurchaseMode,purchaseRound } from "../../../cascade-8/src/goal-rush/round";
import type { Round } from "../../../cascade-8/src/goal-rush/round";
const router=Router();
// Fail closed outside the explicitly enabled, isolated test runtime.
router.use("/goal-rush",(req,res,next)=>{
 if(process.env.GOAL_RUSH_PREVIEW_WALLET!=="true"||process.env.USE_SUPABASE_DATABASE==="true"){res.status(404).json({error:"GOAL_RUSH_DISABLED"});return;}
 res.setHeader("Cache-Control","no-store");next();
});
function session(req:Request,res:Response,allowNew=false):string|null {
 const old=req.cookies?.[SESSION_COOKIE];
 if(isValidSessionId(old))return old;
 if(!allowNew){res.status(409).json({error:"GOAL_RUSH_SESSION_REQUIRED"});return null;}
 const id=randomUUID();res.cookie(SESSION_COOKIE,id,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:SESSION_COOKIE_MAX_AGE_MS});return id;
}
function money(value:unknown):number {const n=Number(value);if(!Number.isSafeInteger(n)||n<0)throw Error("GOAL_RUSH_UNSAFE_BALANCE");return n;}
router.get("/goal-rush/state",async(req,res,next)=>{
 const id=session(req,res,true);if(!id)return;
 try{
 await pool.query("INSERT INTO shared_wallets(session_id,balance_cents) VALUES($1,$2) ON CONFLICT(session_id) DO NOTHING",[id,INITIAL_SHARED_BALANCE_CENTS]);
 const w=await pool.query("SELECT balance_cents FROM shared_wallets WHERE session_id=$1",[id]);
 const last=await pool.query("SELECT stake_cents,payout_cents FROM goal_rush_rounds WHERE session_id=$1 AND NOT (result ? 'pendingBonus') ORDER BY created_at DESC LIMIT 1",[id]);
 const pending=await pool.query("SELECT idempotency_key,stake_cents,result FROM goal_rush_rounds WHERE session_id=$1 AND result ? 'pendingBonus' LIMIT 1",[id]);
 res.json({balanceCents:money(w.rows[0]?.balance_cents),bets:BETS,bonusPriceMultiplier:BONUS_PRICE_MULTIPLIER,last:last.rows[0]?{stakeCents:money(last.rows[0].stake_cents),payoutCents:money(last.rows[0].payout_cents)}:null,pending:pending.rows[0]?{idempotencyKey:pending.rows[0].idempotency_key,stakeCents:money(pending.rows[0].stake_cents),mode:pending.rows[0].result.mode}:null,bonusChoiceVersion:1,purchasePrices:PURCHASE_PRICES,randomFsWeights:RANDOM_FS_WEIGHTS,math:MATH_VERSION,paytable:PAYTABLE,mathWeights:SYMBOL_WEIGHTS,cupTickets:CUP_TICKETS,pairCopy:PAIR_COPY,pairColumnsPerSpin:1,thirdRepeatWeightFactor:THIRD_REPEAT_WEIGHT_FACTOR});
 }catch(e){next(e);}
});
router.post("/goal-rush/spins",async(req,res,next)=>{
 const id=session(req,res);if(!id)return;
 const stake=req.body?.stakeCents,key=req.body?.idempotencyKey,mode=req.body?.mode??"normal",choice=req.body?.choice;
 if(choice!==undefined&&choice!=="extra"&&choice!=="boost"){res.status(400).json({error:"INVALID_BONUS_CHOICE"});return;}
 if(mode!=="normal"&&mode!=="bonus"&&mode!=="buy-ten"&&mode!=="buy-extra"&&!isPurchaseMode(mode)){res.status(400).json({error:"INVALID_GOAL_RUSH_MODE"});return;}
 if(typeof stake!=="number"||!(BETS as readonly number[]).includes(stake)||typeof key!=="string"||!(/^[A-Za-z0-9_-]{12,100}$/).test(key)){res.status(400).json({error:"INVALID_GOAL_RUSH_INPUT"});return;}
 const cost=roundCost(stake,mode);
 const draw=makePairDraw("normal",randomInt);
 const legacyDraw=(_column:number,scatter:boolean)=>!scatter&&randomInt(1000)<12?"cup" as const:CLUBS[randomInt(CLUBS.length)]!.id;
 const client=await pool.connect();
 try{
 await client.query("BEGIN");
 // The canonical wallet row serializes every debit/credit, including other games.
 await client.query("INSERT INTO shared_wallets(session_id,balance_cents) VALUES($1,$2) ON CONFLICT(session_id) DO NOTHING",[id,INITIAL_SHARED_BALANCE_CENTS]);
 const w=await client.query("SELECT balance_cents FROM shared_wallets WHERE session_id=$1 FOR UPDATE",[id]);
 const before=money(w.rows[0]?.balance_cents);
 const dupe=await client.query("SELECT id,stake_cents,result FROM goal_rush_rounds WHERE session_id=$1 AND idempotency_key=$2",[id,key]);
 if(dupe.rows[0]){
  if(money(dupe.rows[0].stake_cents)!==stake||(dupe.rows[0].result?.mode??"normal")!==mode){await client.query("ROLLBACK");res.status(409).json({error:"IDEMPOTENCY_KEY_REUSED"});return;}
  const previous=dupe.rows[0].result as Round;
  if(choice&&previous.pendingBonus){
   const round=finishBonus(previous,(previous.mathVersion===MATH_VERSION||previous.mathVersion===V5_MATH_VERSION||previous.mathVersion===V4_MATH_VERSION||previous.mathVersion===V3_MATH_VERSION||previous.mathVersion===V2_MATH_VERSION)?makePairDraw(choice,randomInt,previous.mathVersion):previous.mathVersion===V1_MATH_VERSION?makeDraw(choice,randomInt,V1_MATH_VERSION):legacyDraw,choice);
   const after=money(before+round.payoutCents);
   await client.query("UPDATE shared_wallets SET balance_cents=$2,updated_at=now() WHERE session_id=$1",[id,after]);
   await client.query("UPDATE goal_rush_rounds SET payout_cents=$2,result=$3::jsonb WHERE id=$1",[dupe.rows[0].id,round.payoutCents,JSON.stringify(round)]);
   await client.query("COMMIT");res.json({round,balanceCents:after,replayed:false});return;
  }
  if(choice&&previous.bonusChoice!==choice){await client.query("ROLLBACK");res.status(409).json({error:"BONUS_ALREADY_CHOSEN"});return;}
  await client.query("COMMIT");res.json({round:previous,balanceCents:before,replayed:true});return;
 }
 if(choice){await client.query("ROLLBACK");res.status(409).json({error:"BONUS_NOT_FOUND"});return;}
 if(mode==="bonus"||mode==="buy-ten"||mode==="buy-extra"){await client.query("ROLLBACK");res.status(400).json({error:"INVALID_GOAL_RUSH_MODE"});return;}
 const unfinished=await client.query("SELECT 1 FROM goal_rush_rounds WHERE session_id=$1 AND result ? 'pendingBonus' LIMIT 1",[id]);
 if(unfinished.rowCount){await client.query("ROLLBACK");res.status(409).json({error:"BONUS_PENDING"});return;}
 if(before<cost){await client.query("ROLLBACK");res.status(402).json({error:"INSUFFICIENT_GOAL_RUSH_CREDITS"});return;}
 // Fixed versioned profiles, using server-side cryptographic randomness.
 const round=isPurchaseMode(mode)?purchaseRound(stake,makePairDraw(mode==="buy-boost"?"boost":"extra",randomInt),mode,randomInt):{...beginRound(stake,draw,mode),mathVersion:MATH_VERSION};
 const after=money(before-cost+round.payoutCents);
 await client.query("UPDATE shared_wallets SET balance_cents=$2,updated_at=now() WHERE session_id=$1",[id,after]);
 await client.query("INSERT INTO goal_rush_rounds(id,session_id,idempotency_key,stake_cents,payout_cents,result) VALUES($1,$2,$3,$4,$5,$6::jsonb)",[randomUUID(),id,key,stake,round.payoutCents,JSON.stringify(round)]);
 await client.query("COMMIT");res.status(201).json({round,balanceCents:after,replayed:false});
 }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});
export default router;

import {bigint,index,jsonb,pgTable,text,timestamp,uniqueIndex} from "drizzle-orm/pg-core";
export const goalRushRounds=pgTable("goal_rush_rounds",{
 id:text("id").primaryKey(),sessionId:text("session_id").notNull(),idempotencyKey:text("idempotency_key").notNull(),
 stakeCents:bigint("stake_cents",{mode:"number"}).notNull(),payoutCents:bigint("payout_cents",{mode:"number"}).notNull(),
 result:jsonb("result").notNull(),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
},t=>[uniqueIndex("goal_rush_rounds_session_idempotency_idx").on(t.sessionId,t.idempotencyKey),index("goal_rush_rounds_session_created_idx").on(t.sessionId,t.createdAt)]);

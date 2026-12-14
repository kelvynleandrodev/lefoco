"use client";

import { useState } from "react";
import { Award, Crown, Flame, Gem, Shield, ShoppingBag, Sparkles, Trophy, Zap } from "lucide-react";
import { TicoMascot } from "@/components/TicoMascot";
import {
  buildWeeklyLeaderboard,
  computeAchievements,
  getLevelInfo,
  getUserLeague,
  isDoubleXpActive,
} from "@/lib/gamification";
import type { AppDataState, MascotAccessory } from "@/types/book";

interface PodiumViewProps {
  state: AppDataState;
  onBuyFreeze: () => void;
  onBuyDoubleXp: () => void;
  onBuyOrEquipAccessory: (accessory: MascotAccessory, cost: number) => void;
}

const ACCESSORY_SHOP: Array<{
  id: MascotAccessory;
  name: string;
  desc: string;
  cost: number;
  emoji: string;
}> = [
  {
    id: "headphones",
    name: "Fone Lo-fi",
    desc: "Visual focado para Tico",
    cost: 25,
    emoji: "🎧",
  },
  {
    id: "wizard",
    name: "Chapéu Mago",
    desc: "Magia literária nas leituras",
    cost: 40,
    emoji: "🧙",
  },
  {
    id: "crown",
    name: "Coroa Dourada",
    desc: "Ostente na Liga Diamante",
    cost: 65,
    emoji: "👑",
  },
];

export function PodiumView({
  state,
  onBuyFreeze,
  onBuyDoubleXp,
  onBuyOrEquipAccessory,
}: PodiumViewProps) {
  const [subTab, setSubTab] = useState<"league" | "shop" | "badges">("league");
  const { user } = state;

  const league = getUserLeague(user.weeklyXp);
  const levelInfo = getLevelInfo(user.xp);
  const leaderboard = buildWeeklyLeaderboard(user);
  const achievements = computeAchievements(state);
  const doubleXp = isDoubleXpActive(user);

  const userRank = leaderboard.findIndex((r) => r.isUser) + 1;

  return (
    <div className="space-y-5 pb-8">
      {/* Level & League Overview Banner */}
      <section className="foco-hero-card rounded-3xl p-5 flex items-center justify-between gap-4">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold"
              style={{ backgroundColor: league.badgeBg, color: league.color }}
            >
              <Trophy className="w-3.5 h-3.5" />
              {league.name}
            </span>
            <span className="text-xs font-bold text-slate-300">#{userRank} no pódio</span>
          </div>
          <h1 className="font-display text-xl font-extrabold text-white">
            Nível {levelInfo.level} · {levelInfo.title}
          </h1>
          <div className="space-y-1">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-[#7c6bff] transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] font-mono text-slate-300">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP para o próximo nível
            </p>
          </div>
        </div>
        <TicoMascot mood="happy" accessory={user.mascotAccessory} size={68} className="shrink-0" />
      </section>

      {/* Sub-navigation pills */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#14151f] border border-white/8 p-1.5">
        {(
          [
            { id: "league", label: "Pódio", icon: Crown },
            { id: "shop", label: "Loja", icon: ShoppingBag },
            { id: "badges", label: "Conquistas", icon: Award },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                subTab === item.id
                  ? "bg-[#7c6bff] text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WEEKLY LEADERBOARD */}
      {subTab === "league" && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              ▲ Acumule XP para subir de liga
            </span>
            <span className="text-xs font-mono text-slate-400">{user.weeklyXp} XP semana</span>
          </div>

          <div className="space-y-2">
            {leaderboard.map((row, idx) => {
              const rank = idx + 1;
              const isPromo = rank <= 3;
              return (
                <div
                  key={row.id}
                  className={`rounded-2xl px-4 py-3 flex items-center gap-3 border transition ${
                    row.isUser
                      ? "bg-[#7c6bff]/18 border-[#7c6bff]/60"
                      : "bg-[#14151f] border-white/6"
                  }`}
                >
                  <span
                    className={`w-6 text-center font-mono text-sm font-extrabold ${
                      rank === 1
                        ? "text-amber-400"
                        : rank === 2
                        ? "text-slate-200"
                        : rank === 3
                        ? "text-amber-600"
                        : isPromo
                        ? "text-emerald-400"
                        : "text-slate-500"
                    }`}
                  >
                    {rank}
                  </span>

                  <div className="h-9 w-9 rounded-full bg-[#1e2030] flex items-center justify-center text-lg">
                    {row.avatarEmoji}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-extrabold text-white truncate">
                      {row.name} {row.isUser && "(Você)"}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      Lendo: {row.bookHint} · 🔥 {row.streak}d
                    </p>
                  </div>

                  <span className="font-mono text-xs font-extrabold text-amber-300">
                    {row.weeklyXp} XP
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: GEM SHOP */}
      {subTab === "shop" && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-[#161826] border border-sky-400/25 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Seu saldo de gemas</span>
            <span className="inline-flex items-center gap-1.5 text-base font-mono font-extrabold text-sky-300">
              <Gem className="w-4 h-4 fill-sky-400/30" />
              {user.gems}
            </span>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Poderes de Foco
            </h2>

            <div className="foco-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Congelador de Ofensiva</p>
                  <p className="text-xs text-slate-400">
                    Protege sua chama se pular 1 dia ({user.streakFreezes} ativo)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={user.gems < 25}
                onClick={onBuyFreeze}
                className="duo-btn-indigo shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold text-sky-300 disabled:opacity-40"
              >
                💎 25
              </button>
            </div>

            <div className="foco-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">Poção 2x XP (15 min)</p>
                  <p className="text-xs text-slate-400">
                    {doubleXp ? "Já ativo agora!" : "Dobra todo XP ganho por 15 minutos"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={user.gems < 20 || doubleXp}
                onClick={onBuyDoubleXp}
                className="duo-btn-indigo shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold text-amber-300 disabled:opacity-40"
              >
                {doubleXp ? "Ativo" : "💎 20"}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Visual do Tico
            </h2>
            <div className="grid grid-cols-1 gap-2.5">
              {ACCESSORY_SHOP.map((item) => {
                const unlocked = user.unlockedAccessories.includes(item.id);
                const equipped = user.mascotAccessory === item.id;
                return (
                  <div
                    key={item.id}
                    className="foco-card rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-2xl bg-[#1e2030] flex items-center justify-center text-xl">
                        {item.emoji}
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">{item.name}</p>
                        <p className="text-xs text-slate-400">{item.desc}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked && user.gems < item.cost}
                      onClick={() => onBuyOrEquipAccessory(item.id, item.cost)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                        equipped
                          ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-300"
                          : unlocked
                          ? "duo-btn-purple text-white"
                          : "duo-btn-indigo text-sky-300 disabled:opacity-40"
                      }`}
                    >
                      {equipped
                        ? "Equipado ✓"
                        : unlocked
                        ? "Equipar"
                        : `💎 ${item.cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: CONQUISTAS */}
      {subTab === "badges" && (
        <section className="space-y-3">
          {achievements.map((ach) => {
            const pct = Math.min(100, Math.round((ach.progress / ach.nextThreshold) * 100));
            return (
              <div key={ach.id} className="foco-card rounded-2xl p-4 flex items-center gap-3.5">
                <div
                  className="h-12 w-12 shrink-0 rounded-2xl flex flex-col items-center justify-center font-extrabold text-white border border-white/10"
                  style={{ backgroundColor: `${ach.color}26`, color: ach.color }}
                >
                  {ach.icon === "flame" ? (
                    <Flame className="w-5 h-5" />
                  ) : ach.icon === "scan" ? (
                    <Sparkles className="w-5 h-5" />
                  ) : (
                    <Award className="w-5 h-5" />
                  )}
                  <span className="text-[9px] font-mono mt-0.5">
                    {ach.tier}/{ach.maxTier}
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-white truncate">{ach.title}</p>
                    <span className="text-[11px] font-mono text-slate-400">
                      {ach.progress}/{ach.nextThreshold}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{ach.description}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0a0b10]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: ach.color }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

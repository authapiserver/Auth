import { useState } from "react";
import PanelLayout from "@/components/PanelLayout";
import RequireAuth from "@/components/RequireAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  List, Search, PauseCircle, Play, Ban, CalendarPlus,
  Loader2, KeyRound, Clock, CheckCircle2, AlertCircle, XCircle, Package as PackageIcon, Smartphone, RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";

type KeyStatus = "pending" | "active" | "paused" | "banned" | "expired";

const STATUS_CONFIG: Record<KeyStatus, { label: string; className: string; icon: React.ElementType }> = {
  pending: { label: "Aguardando", className: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20", icon: Clock },
  active: { label: "Ativa", className: "bg-green-500/10 text-green-500 border-green-500/20", icon: CheckCircle2 },
  paused: { label: "Pausada", className: "bg-blue-500/10 text-blue-500 border-blue-500/20", icon: PauseCircle },
  banned: { label: "Banida", className: "bg-red-500/10 text-red-500 border-red-500/20", icon: XCircle },
  expired: { label: "Expirada", className: "bg-gray-500/10 text-gray-500 border-gray-500/20", icon: AlertCircle },
};

function AddDaysDialog({
  keyId, keyValue, open, onClose
}: { keyId: number; keyValue: string; open: boolean; onClose: () => void }) {
  const [days, setDays] = useState(1);
  const utils = trpc.useUtils();
  const addDaysMutation = trpc.keys.addDays.useMutation({
    onSuccess: () => {
      toast.success(`${days} dia(s) adicionado(s) à key ${keyValue}`);
      utils.keys.list.invalidate();
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border text-foreground max-w-sm shadow-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-primary" />
            Adicionar Dias
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="p-3 bg-secondary/50 rounded-lg border border-border">
            <p className="text-xs text-muted-foreground uppercase font-bold mb-1">Key Selecionada</p>
            <p className="font-mono text-sm text-foreground break-all">{keyValue}</p>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-foreground">Quantidade de Dias</label>
            <Input
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={e => setDays(Math.max(1, parseInt(e.target.value) || 1))}
              className="bg-input border-border text-foreground h-11"
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose} className="border-border flex-1">Cancelar</Button>
          <Button
            onClick={() => addDaysMutation.mutate({ id: keyId, days })}
            disabled={addDaysMutation.isPending}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold flex-1"
          >
            {addDaysMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ManageKeysContent() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<KeyStatus | "all">("all");
  const [addDaysTarget, setAddDaysTarget] = useState<{ id: number; key: string } | null>(null);

  const { data: keys, isLoading } = trpc.keys.list.useQuery();
  const utils = trpc.useUtils();

  const pauseMutation = trpc.keys.pause.useMutation({
    onSuccess: (data) => {
      toast.success(data.status === "paused" ? "Key pausada" : "Key reativada");
      utils.keys.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const banMutation = trpc.keys.ban.useMutation({
    onSuccess: () => {
      toast.success("Key banida");
      utils.keys.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const resetDeviceMutation = trpc.keys.resetDevice.useMutation({
    onSuccess: () => {
      toast.success("Dispositivo desvinculado com sucesso!");
      utils.keys.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const filtered = (keys ?? []).filter(k => {
    const matchSearch = k.key.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || k.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const statusFilters: Array<KeyStatus | "all"> = ["all", "pending", "active", "paused", "banned", "expired"];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Gerenciar Keys</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            Visualize e controle todas as chaves de acesso geradas
          </p>
        </div>
        <div className="flex items-center gap-2 bg-secondary/30 px-3 py-1.5 rounded-full border border-border">
          <KeyRound className="w-4 h-4 text-primary" />
          <span className="text-sm font-bold text-foreground">
            {keys?.length ?? 0} <span className="text-muted-foreground font-normal">Total</span>
          </span>
        </div>
      </div>

      {/* Filters */}
      <Card className="bg-card border-border shadow-sm">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por key..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 bg-input border-border text-foreground placeholder:text-muted-foreground h-11"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {statusFilters.map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold border transition-all uppercase tracking-wider",
                  filterStatus === s
                    ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20"
                    : "bg-secondary/50 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                )}
              >
                {s === "all" ? "Todas" : STATUS_CONFIG[s].label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Keys list */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="col-span-full flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <Card className="col-span-full bg-card border-border border-dashed py-20 text-center">
            <KeyRound className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">Nenhuma key encontrada com esses filtros</p>
          </Card>
        ) : (
          filtered.map(k => {
            const cfg = STATUS_CONFIG[k.status as KeyStatus] ?? STATUS_CONFIG.pending;
            const StatusIcon = cfg.icon;
            const canPause = k.status === "active" || k.status === "paused";
            const canBan = k.status !== "banned";

            return (
              <Card key={k.id} className="bg-card border-border overflow-hidden hover:shadow-md transition-shadow group">
                <CardContent className="p-0">
                  <div className="p-4 space-y-4">
                    {/* Header: Key + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-base font-bold text-foreground tracking-widest break-all">
                            {k.key}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className={cn(
                            "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase",
                            cfg.className
                          )}>
                            <StatusIcon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                          {k.packageName && (
                            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-primary/20 bg-primary/5 text-primary uppercase">
                              <PackageIcon className="w-3 h-3" />
                              {k.packageName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <p className="text-muted-foreground uppercase font-bold text-[9px]">Duração</p>
                        <p className="text-foreground font-medium flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                          {k.durationDays + (k.extraDays ?? 0)} dias
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-muted-foreground uppercase font-bold text-[9px]">Expiração</p>
                        <p className={cn(
                          "font-medium flex items-center gap-1.5",
                          k.expiresAt ? "text-foreground" : "text-yellow-500/70"
                        )}>
                          <CalendarPlus className="w-3.5 h-3.5 text-muted-foreground" />
                          {k.expiresAt ? new Date(k.expiresAt).toLocaleDateString("pt-BR") : "Aguardando Ativação"}
                        </p>
                      </div>
                      <div className="col-span-2 space-y-1">
                        <p className="text-muted-foreground uppercase font-bold text-[9px]">Dispositivo Vinculado</p>
                        <div className="flex items-center justify-between bg-secondary/30 p-2 rounded-lg border border-border">
                          <p className="text-foreground font-mono text-[11px] truncate flex-1 mr-2">
                            {k.deviceId ? k.deviceId : "Nenhum dispositivo vinculado"}
                          </p>
                          {k.deviceId && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if(confirm("Deseja desvincular o dispositivo desta key?")) {
                                  resetDeviceMutation.mutate({ id: k.id });
                                }
                              }}
                              className="h-6 px-2 text-[10px] gap-1 text-blue-500 hover:text-blue-400 hover:bg-blue-500/10"
                            >
                              <RefreshCw className="w-3 h-3" /> Reset
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex border-t border-border divide-x divide-border">
                    {canPause && (
                      <button
                        onClick={() => pauseMutation.mutate({ id: k.id })}
                        disabled={pauseMutation.isPending}
                        className="flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-secondary/50 transition-colors disabled:opacity-50"
                      >
                        {k.status === "paused" ? (
                          <><Play className="w-4 h-4 text-blue-500" /> Reativar</>
                        ) : (
                          <><PauseCircle className="w-4 h-4 text-blue-500" /> Pausar</>
                        )}
                      </button>
                    )}
                    {canBan && (
                      <button
                        onClick={() => banMutation.mutate({ id: k.id })}
                        disabled={banMutation.isPending}
                        className="flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-red-500/10 text-red-500 transition-colors disabled:opacity-50"
                      >
                        <Ban className="w-4 h-4" /> Banir
                      </button>
                    )}
                    <button
                      onClick={() => setAddDaysTarget({ id: k.id, key: k.key })}
                      className="flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-primary/10 text-primary transition-colors"
                    >
                      <CalendarPlus className="w-4 h-4" /> +Dias
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {addDaysTarget && (
        <AddDaysDialog
          keyId={addDaysTarget.id}
          keyValue={addDaysTarget.key}
          open={true}
          onClose={() => setAddDaysTarget(null)}
        />
      )}
    </div>
  );
}

export default function ManageKeys() {
  return (
    <RequireAuth>
      <PanelLayout title="Gerenciar Keys">
        <ManageKeysContent />
      </PanelLayout>
    </RequireAuth>
  );
}

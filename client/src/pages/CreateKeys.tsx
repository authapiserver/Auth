import { useState } from "react";
import PanelLayout from "@/components/PanelLayout";
import RequireAuth from "@/components/RequireAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  KeyRound, Copy, CheckCheck, Sparkles, Clock, Loader2, Plus, Minus, Package as PackageIcon, Type, Zap, TrendingUp, Award
} from "lucide-react";
import { cn } from "@/lib/utils";

const DURATIONS = [
  { days: 1, label: "1 Dia", description: "Acesso Rápido", color: "from-orange-500 to-amber-500", icon: Zap },
  { days: 7, label: "7 Dias", description: "Semana Completa", color: "from-blue-500 to-cyan-500", icon: TrendingUp },
  { days: 30, label: "30 Dias", description: "Mês Inteiro", color: "from-purple-500 to-pink-500", icon: Award },
];

function CreateKeysContent() {
  const [count, setCount] = useState(1);
  const [duration, setDuration] = useState(1);
  const [prefix, setPrefix] = useState("");
  const [packageId, setPackageId] = useState<string>("none");
  const [generatedKeys, setGeneratedKeys] = useState<string[]>([]);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const { data: packages } = trpc.packages.list.useQuery();
  
  const generateMutation = trpc.keys.generate.useMutation({
    onSuccess: (data) => {
      setGeneratedKeys(data.keys);
      toast.success(`${data.count} key${data.count > 1 ? "s" : ""} gerada${data.count > 1 ? "s" : ""} com sucesso!`);
      utils.keys.list.invalidate();
      utils.dashboard.stats.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Erro ao gerar keys");
    },
  });

  const handleGenerate = () => {
    generateMutation.mutate({ 
      count, 
      durationDays: duration,
      prefix: prefix || undefined,
      packageId: packageId === "none" ? undefined : parseInt(packageId)
    });
  };

  const copyKey = (key: string, index: number) => {
    navigator.clipboard.writeText(key);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const copyAll = () => {
    navigator.clipboard.writeText(generatedKeys.join("\n"));
    setCopiedAll(true);
    toast.success("Todas as keys copiadas!");
    setTimeout(() => setCopiedAll(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-2xl animate-fade-in-up">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Gerar Keys</h2>
        <p className="text-muted-foreground text-sm mt-0.5">Gere novas keys com prefixos e vincule-as a pacotes específicos</p>
      </div>

      <Card className="bg-card border-border shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            Configurações de Geração
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Prefixo */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5" />
                Prefixo (Opcional)
              </Label>
              <Input
                placeholder="Ex: FFH4X"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                className="bg-input border-border uppercase"
              />
              <p className="text-[10px] text-muted-foreground">Ex: {prefix ? prefix : "PREFIX"}-ABC123XYZ</p>
            </div>

            {/* Package */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                <PackageIcon className="w-3.5 h-3.5" />
                Vincular a Package
              </Label>
              <Select value={packageId} onValueChange={setPackageId}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue placeholder="Selecione um package" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="none">Nenhum (Livre)</SelectItem>
                  {packages?.map((pkg) => (
                    <SelectItem key={pkg.id} value={pkg.id.toString()}>
                      {pkg.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Duração */}
          <div className="space-y-3">
            <Label className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Duração da Key
            </Label>
            <div className="grid grid-cols-3 gap-3">
              {DURATIONS.map(d => (
                <button
                  key={d.days}
                  onClick={() => setDuration(d.days)}
                  className={cn(
                    "relative overflow-hidden rounded-xl border-2 transition-all duration-200 group",
                    duration === d.days
                      ? "border-white/30 shadow-2xl shadow-primary/30"
                      : "border-border hover:border-white/20"
                  )}
                >
                  {/* Background Gradient */}
                  <div className={cn(
                    "absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-10 transition-opacity duration-200",
                    d.color
                  )} />
                  
                  {/* Selected Indicator */}
                  {duration === d.days && (
                    <div className={cn(
                      "absolute inset-0 bg-gradient-to-br opacity-20",
                      d.color
                    )} />
                  )}
                  
                  {/* Content */}
                  <div className="relative p-4 flex flex-col items-center gap-2 z-10">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-200",
                      duration === d.days
                        ? cn("bg-gradient-to-br text-white shadow-lg", d.color)
                        : "bg-secondary/50 text-muted-foreground group-hover:bg-secondary/80"
                    )}>
                      <d.icon className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className={cn(
                        "text-sm font-bold transition-colors duration-200",
                        duration === d.days ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                      )}>
                        {d.label}
                      </p>
                      <p className={cn(
                        "text-[10px] transition-colors duration-200",
                        duration === d.days ? "text-primary font-semibold" : "text-muted-foreground/60"
                      )}>
                        {d.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quantidade */}
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase text-muted-foreground">
              Quantidade de Keys
            </Label>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setCount(Math.max(1, count - 1))}
                className="w-10 h-10 rounded-lg border border-border bg-secondary flex items-center justify-center text-foreground hover:bg-secondary/80 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <Input
                type="number"
                min={1}
                max={100}
                value={count}
                onChange={e => setCount(Math.min(100, Math.max(1, parseInt(e.target.value) || 1)))}
                className="w-20 text-center bg-input border-border text-foreground h-10 font-bold"
              />
              <button
                onClick={() => setCount(Math.min(100, count + 1))}
                className="w-10 h-10 rounded-lg border border-border bg-secondary flex items-center justify-center text-foreground hover:bg-secondary/80 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-muted-foreground ml-2">
                {count > 1 ? `${count} keys` : "1 key"}
              </span>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending}
            className="w-full h-12 font-bold bg-primary hover:bg-primary/90 text-primary-foreground text-base shadow-lg shadow-primary/20"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Gerando Keys...
              </>
            ) : (
              <>
                <KeyRound className="w-5 h-5 mr-2" />
                Gerar {count > 1 ? `${count} Keys` : "Key"}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Keys geradas */}
      {generatedKeys.length > 0 && (
        <Card className="bg-card border-border shadow-md animate-fade-in-up">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <CheckCheck className="w-4 h-4 text-green-500" />
                {generatedKeys.length} Key{generatedKeys.length > 1 ? "s" : ""} Gerada{generatedKeys.length > 1 ? "s" : ""}
              </CardTitle>
              {generatedKeys.length > 1 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyAll}
                  className="h-8 text-xs gap-1.5 border-border bg-secondary/50"
                >
                  {copiedAll ? (
                    <><CheckCheck className="w-3.5 h-3.5 text-green-500" /> Copiado!</>
                  ) : (
                    <><Copy className="w-3.5 h-3.5" /> Copiar Todas</>
                  )}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {generatedKeys.map((key, i) => (
                <div key={key} className="flex items-center justify-between px-4 py-3 group hover:bg-secondary/20 transition-colors">
                  <span className="font-mono text-sm text-foreground font-bold tracking-widest">{key}</span>
                  <button
                    onClick={() => copyKey(key, i)}
                    className="text-muted-foreground hover:text-primary p-1.5 rounded-lg bg-secondary/50 transition-all"
                  >
                    {copiedIndex === i ? (
                      <CheckCheck className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function CreateKeys() {
  return (
    <RequireAuth>
      <PanelLayout title="Gerar Keys">
        <CreateKeysContent />
      </PanelLayout>
    </RequireAuth>
  );
}

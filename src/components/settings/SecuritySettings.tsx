import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useOrgSettings } from "@/hooks/useOrgSettings";
import { UnsavedBar } from "@/components/settings/UnsavedBar";

export function SecuritySettings() {
  const { user } = useAuth();
  const { can, isSuperAdmin } = usePermissions();
  const isAdmin = can.manageSettings || isSuperAdmin;
  const [signingOut, setSigningOut] = useState(false);

  // Session timeout is an organisation-wide policy, persisted server-side so it
  // survives a reload and applies on every device (localStorage kept in sync so
  // the session watchdog can read it synchronously).
  const security = useOrgSettings(
    "security",
    { sessionTimeout: localStorage.getItem("session_timeout") || "60" },
    { successMessage: "Security settings saved" }
  );

  const timeout = String(security.values.sessionTimeout ?? "60");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [removing, setRemoving] = useState(false);
  const factors = useQuery({
    queryKey: ["my-mfa-factors", user?.id], enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) { toast.error(`Could not check two-factor status: ${error.message}`); throw error; }
      return data?.totp || [];
    },
  });
  const factor = factors.data?.[0];
  const has2FA = !!factor;

  // Removing a verified factor needs a fresh code from the authenticator app.
  const removeFactor = async () => {
    if (!factor) return;
    setRemoving(true);
    try {
      const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: factor.id });
      if (chErr) throw chErr;
      const { error: vErr } = await supabase.auth.mfa.verify({ factorId: factor.id, challengeId: ch.id, code: code.trim() });
      if (vErr) throw vErr;
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw error;
      setCode("");
      toast.success("Two-factor sign-in removed");
      qc.invalidateQueries({ queryKey: ["my-mfa-factors"] });
    } catch (e: any) {
      toast.error(`Could not remove two-factor sign-in: ${e?.message || "unknown error"}`);
    } finally { setRemoving(false); }
  };

  useEffect(() => {
    localStorage.setItem("session_timeout", timeout);
  }, [timeout]);

  const handleTimeoutChange = (val: string) => {
    security.setField("sessionTimeout", val);
  };

  const handleSignOutOthers = async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut({ scope: "others" as any });
      toast.success("All other sessions signed out");
    } catch (e: any) {
      toast.error(e.message || "Failed to sign out other sessions");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2"><Shield className="h-5 w-5" />Security Settings</h3>
        <p className="text-sm text-muted-foreground mt-1">Manage your security and session preferences</p>
      </div>

      <Card className="workspace-card">
        <CardContent className="p-6 space-y-6">
          {/* 2FA */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Two-Factor Authentication</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Optional. Add an extra layer of security to your account</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={has2FA ? "default" : "secondary"}>{has2FA ? "Enabled" : "Disabled"}</Badge>
              {!factors.isLoading && !has2FA && <Button size="sm" variant="outline" onClick={() => navigate("/setup-2fa")}>Turn on</Button>}
            </div>
          </div>
          {has2FA && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="remove-2fa-code" className="text-xs">Code from your authenticator app</Label>
                <Input id="remove-2fa-code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className="w-36" />
              </div>
              <Button size="sm" variant="outline" disabled={code.trim().length !== 6 || removing} onClick={removeFactor}>
                {removing ? "Removing…" : "Remove two-factor"}
              </Button>
            </div>
          )}

          {/* Session timeout */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label className="text-sm font-medium">Session Timeout</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Auto-lock after period of inactivity</p>
            </div>
            <Select value={timeout} onValueChange={handleTimeoutChange} disabled={!isAdmin}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="15">15 minutes</SelectItem>
                <SelectItem value="30">30 minutes</SelectItem>
                <SelectItem value="60">1 hour</SelectItem>
                <SelectItem value="240">4 hours</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <UnsavedBar
                isDirty={security.isDirty}
                isSaving={security.isSaving}
                onSave={security.save}
                onReset={security.reset}
              />
            </div>
          )}

          {/* Sign out others */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Sign Out All Other Sessions</Label>
              <p className="text-xs text-muted-foreground mt-0.5">End all sessions except this one</p>
            </div>
            <Button variant="destructive" size="sm" onClick={handleSignOutOthers} disabled={signingOut}>
              <LogOut className="h-3.5 w-3.5 mr-1" />{signingOut ? "Signing out..." : "Sign Out Others"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

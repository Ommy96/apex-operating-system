import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package, Plus, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDistributions } from '@/hooks/useDistributions';
import { usePermissions } from '@/hooks/usePermissions';
import { useNeedTypes } from '@/hooks/useNeeds';
import { distributionSummary, DISTRIBUTION_STATUS, DISTRIBUTION_TYPE, isDistributionStatus } from '@/lib/distributions';
import { PageHeroHeader } from '@/components/PageHeroHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const today = () => new Date().toISOString().slice(0,10);
const initialItem = () => ({program_id:'',project_id:'',beneficiary_id:'',item_description:'',quantity:1,unit:'item',distribution_date:today(),distribution_type:DISTRIBUTION_TYPE.IN_KIND as string,need_type_id:'',notes:''});
export default function Distributions() {
  const [params,setParams] = useSearchParams();
  const batchId = params.get('batch');
  const {batches,rows,createBatch,create,updateStatus,orgId} = useDistributions(batchId);
  const {can} = usePermissions();
  const needTypes = useNeedTypes();
  const [batchOpen,setBatchOpen] = useState(false);
  const [itemOpen,setItemOpen] = useState(false);
  const [batch,setBatch] = useState({name:'',planned_date:today(),notes:'',program_id:'',project_id:''});
  const [item,setItem] = useState(initialItem);
  const [search,setSearch] = useState('');
  const scopes = useQuery({
    queryKey:['distribution-scope-options',orgId],enabled:!!orgId && (batchOpen || itemOpen),
    queryFn:async () => {
      const [programmes,projects]=await Promise.all([
        supabase.from('programs').select('id,name').eq('organization_id',orgId!).is('deleted_at',null).order('name'),
        supabase.from('projects').select('id,name,program_id').eq('organization_id',orgId!).is('deleted_at',null).order('name'),
      ]);
      if(programmes.error)throw programmes.error;
      if(projects.error)throw projects.error;
      return {programmes:programmes.data ?? [],projects:projects.data ?? []};
    },
  });
  const scopePicker = (value:{program_id:string;project_id:string},setValue:(scope:{program_id:string;project_id:string})=>void) => <div className="grid grid-cols-2 gap-3">
    <div><Label>Programme (optional)</Label><Select value={value.program_id || 'none'} onValueChange={id=>setValue({program_id:id==='none'?'':id,project_id:''})}><SelectTrigger><SelectValue placeholder="Organisation" /></SelectTrigger><SelectContent><SelectItem value="none">Organisation</SelectItem>{scopes.data?.programmes.map(p=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
    <div><Label>Project (optional)</Label><Select value={value.project_id || 'none'} onValueChange={id=>{const project=scopes.data?.projects.find(p=>p.id===id);setValue({program_id:project?.program_id || value.program_id,project_id:project?.id || ''});}}><SelectTrigger><SelectValue placeholder="No project" /></SelectTrigger><SelectContent><SelectItem value="none">No project</SelectItem>{scopes.data?.projects.filter(p=>!value.program_id || p.program_id===value.program_id).map(p=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
    {scopes.error && <p className="col-span-2" role="alert">{scopes.error.message}</p>}
  </div>;
  const people = useQuery({
    queryKey:['distribution-people',orgId,search],enabled:!!orgId && itemOpen,
    queryFn:async () => {
      let q = supabase.from('beneficiaries').select('id,display_name,first_name,last_name').eq('organization_id',orgId!).is('deleted_at',null).order('display_name').limit(50);
      if(search.trim()) q=q.ilike('display_name',`%${search.trim().replace(/[%_]/g,'')}%`);
      const {data,error}=await q;
      if(error) throw error;
      return data ?? [];
    },
  });
  const summary = distributionSummary(rows.data ?? []);
  const batchName = batches.data?.find(b=>b.id===batchId)?.name;
  const error = rows.error || batches.error;
  const changeBatch = (id:string) => setParams(prev=>{const next=new URLSearchParams(prev);if(id==='all')next.delete('batch');else next.set('batch',id);return next;});
  return <div className="space-y-6">
    <div className="print:hidden"><PageHeroHeader title="Distributions" description="Plan and record what was given, to whom and when — quantities only." icon={Package} /></div>
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <div className="min-w-60"><Label>Distribution batch</Label><Select value={batchId ?? 'all'} onValueChange={changeBatch}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All distributions</SelectItem>{batches.data?.map(b=><SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div>
      {can.editBeneficiaries && <><Button onClick={()=>setBatchOpen(true)} variant="outline"><Plus className="h-4 w-4" />Create batch</Button><Button onClick={()=>setItemOpen(true)}><Plus className="h-4 w-4" />Plan distribution</Button></>}
      <Button variant="outline" onClick={()=>window.print()} disabled={rows.isLoading || !!error}><Printer className="h-4 w-4" />Print distribution sheet</Button>
    </div>
    {error ? <Card><CardContent className="py-6 space-y-3"><p role="alert">Distributions could not be loaded: {error.message}</p><Button variant="outline" onClick={()=>{rows.refetch();batches.refetch();}}>Retry</Button></CardContent></Card> : rows.isLoading || batches.isLoading ? <Skeleton className="h-64" /> : <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Planned recipients',summary.total],['Delivered',summary.delivered],['Delivered %',`${summary.deliveredPercent}%`],['Not collected',summary.notCollected]].map(([label,value])=><Card key={label}><CardContent className="py-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{value}</p></CardContent></Card>)}</div>
      <Card><CardHeader><CardTitle>{batchName || 'Distribution sheet'}</CardTitle></CardHeader><CardContent className="overflow-x-auto">{!rows.data?.length ? <p className="py-8 text-center text-muted-foreground">No distributions recorded.</p> : <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Recipient</TableHead><TableHead>Item</TableHead><TableHead>Quantity</TableHead><TableHead>Status</TableHead><TableHead className="print:hidden">Update</TableHead><TableHead className="hidden print:table-cell">Signature</TableHead></TableRow></TableHeader><TableBody>{rows.data.map(row=><TableRow key={row.id}>
        <TableCell>{row.distribution_date}</TableCell><TableCell>{row.beneficiaries?.display_name || [row.beneficiaries?.first_name,row.beneficiaries?.last_name].filter(Boolean).join(' ') || row.households?.household_name || 'Recipient'}</TableCell><TableCell>{row.item_description}</TableCell><TableCell>{row.quantity} {row.unit}</TableCell><TableCell><Badge variant="outline">{row.status.replace(/_/g,' ')}</Badge></TableCell><TableCell className="print:hidden">{can.editBeneficiaries && <Select value={row.status} disabled={updateStatus.isPending} onValueChange={status=>{if(!isDistributionStatus(status,row.status))updateStatus.mutate({id:row.id,status});}}><SelectTrigger aria-label={`Status for ${row.item_description}`} className="w-36"><SelectValue /></SelectTrigger><SelectContent>{Object.values(DISTRIBUTION_STATUS).map(status=><SelectItem key={status} value={status}>{status.replace(/_/g,' ')}</SelectItem>)}</SelectContent></Select>}</TableCell><TableCell className="hidden print:table-cell">____________</TableCell>
      </TableRow>)}</TableBody></Table>}</CardContent></Card>
    </>}
    <Dialog open={batchOpen} onOpenChange={setBatchOpen}><DialogContent><DialogHeader><DialogTitle>Create distribution batch</DialogTitle></DialogHeader><form className="space-y-4" onSubmit={e=>{e.preventDefault();createBatch.mutate({...batch,program_id:batch.program_id || null,project_id:batch.project_id || null},{onSuccess:()=>{setBatchOpen(false);setBatch({name:'',planned_date:today(),notes:'',program_id:'',project_id:''});}});}}>
      {scopePicker(batch,scope=>setBatch({...batch,...scope}))}<div><Label htmlFor="batch-name">Batch name</Label><Input id="batch-name" required value={batch.name} onChange={e=>setBatch({...batch,name:e.target.value})} /></div><div><Label htmlFor="batch-date">Planned date</Label><Input id="batch-date" type="date" required value={batch.planned_date} onChange={e=>setBatch({...batch,planned_date:e.target.value})} /></div><div><Label htmlFor="batch-notes">Notes</Label><Textarea id="batch-notes" value={batch.notes} onChange={e=>setBatch({...batch,notes:e.target.value})} /></div><Button type="submit" loading={createBatch.isPending}>Create batch</Button>
    </form></DialogContent></Dialog>
    <Dialog open={itemOpen} onOpenChange={setItemOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Plan distribution</DialogTitle></DialogHeader><form className="space-y-3" onSubmit={e=>{e.preventDefault();create.mutate({...item,need_type_id:item.need_type_id || null,program_id:item.program_id || null,project_id:item.project_id || null},{onSuccess:()=>{setItemOpen(false);setItem(initialItem());setSearch('');}});}}>
      {batchId ? <p className="text-sm text-muted-foreground">Uses the selected batch’s programme and project.</p> : scopePicker(item,scope=>setItem({...item,...scope}))}<div><Label htmlFor="distribution-search">Search recipients</Label><Input id="distribution-search" value={search} onChange={e=>setSearch(e.target.value)} /></div>
      {people.error ? <p role="alert">{people.error.message}</p> : people.isLoading ? <Skeleton className="h-10" /> : <div><Label>Beneficiary</Label><Select value={item.beneficiary_id} onValueChange={beneficiary_id=>setItem({...item,beneficiary_id})}><SelectTrigger aria-label="Beneficiary"><SelectValue placeholder="Choose a beneficiary" /></SelectTrigger><SelectContent>{people.data?.map(p=><SelectItem key={p.id} value={p.id}>{p.display_name || [p.first_name,p.last_name].filter(Boolean).join(' ')}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">Showing up to 50 permitted recipients. Search to find another person.</p></div>}
      <div><Label htmlFor="distribution-item">Item</Label><Input id="distribution-item" required value={item.item_description} onChange={e=>setItem({...item,item_description:e.target.value})} /></div>
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="distribution-quantity">Quantity</Label><Input id="distribution-quantity" required type="number" min="0.001" step="any" value={item.quantity} onChange={e=>setItem({...item,quantity:Number(e.target.value)})} /></div><div><Label htmlFor="distribution-unit">Unit</Label><Input id="distribution-unit" required value={item.unit} onChange={e=>setItem({...item,unit:e.target.value})} /></div></div>
      <div><Label htmlFor="distribution-date">Distribution date</Label><Input id="distribution-date" type="date" required value={item.distribution_date} onChange={e=>setItem({...item,distribution_date:e.target.value})} /></div>
      <div><Label>Distribution type</Label><Select value={item.distribution_type} onValueChange={distribution_type=>setItem({...item,distribution_type})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.values(DISTRIBUTION_TYPE).map(type=><SelectItem key={type} value={type}>{type.replace(/_/g,' ')}</SelectItem>)}</SelectContent></Select></div>
      <div><Label>Linked need (optional)</Label>{needTypes.error ? <p role="alert">{needTypes.error.message}</p> : <Select value={item.need_type_id || 'none'} onValueChange={id=>setItem({...item,need_type_id:id==='none'?'':id})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">No linked need</SelectItem>{needTypes.data?.map(n=><SelectItem key={n.id} value={n.id}>{n.label}</SelectItem>)}</SelectContent></Select>}<p className="text-xs text-muted-foreground">A delivered item verifies its linked need as met.</p></div>
      <div><Label htmlFor="distribution-notes">Notes</Label><Textarea id="distribution-notes" value={item.notes} onChange={e=>setItem({...item,notes:e.target.value})} /></div><Button type="submit" loading={create.isPending} disabled={!item.beneficiary_id || !!people.error}>Plan distribution</Button>
    </form></DialogContent></Dialog>
  </div>;
}

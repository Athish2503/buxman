import { Button } from '@/components/ui/button';
import { ChevronLeft } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export const SubModuleHeader = ({ title, onBack }: { title: string; onBack: () => void }) => (
  <div className="flex items-center gap-3 mb-6">
    <Button
      variant="outline"
      size="icon"
      onClick={onBack}
      className="h-9 w-9 rounded-lg"
    >
      <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
    </Button>
    <div>
      <h3 className="text-lg font-medium tracking-tight text-foreground">{title}</h3>
      <p className="text-xs text-muted-foreground">Configure your preferences</p>
    </div>
  </div>
);

export const Field = ({ id, label, value, onChange, placeholder, type = 'text' }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</Label>
    <Input
      id={id}
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
    />
  </div>
);

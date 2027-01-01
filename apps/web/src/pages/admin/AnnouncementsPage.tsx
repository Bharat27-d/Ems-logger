import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Plus, Pin, Trash2, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import { DepartmentAnnouncement, AnnouncementCategory, AnnouncementPriority } from '@ems/shared';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Modal } from '../../components/ui/modal';
import { toast } from '../../components/ui/toast';
import { format } from 'date-fns';

export const AnnouncementsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('command_notice');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [pinned, setPinned] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: items, isLoading } = useQuery<DepartmentAnnouncement[]>({
    queryKey: ['announcements'],
    queryFn: () => api.get('/operations/announcements'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/operations/announcements', payload),
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setContent('');
      setFormError(null);
      toast.success('Announcement Posted', 'Visible to all EMS personnel on their dashboard.');
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onError: (err: any) => setFormError(err.message || 'Failed to post announcement'),
  });

  const pinMutation = useMutation({
    mutationFn: ({ id, nextPinned }: { id: string; nextPinned: boolean }) =>
      api.patch(`/operations/announcements/${id}/pin`, { pinned: nextPinned }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['announcements'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/operations/announcements/${id}`),
    onSuccess: () => {
      toast.info('Deleted', 'Announcement removed.');
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-primary" />
            Command Announcements & Shift Handover
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Post department notices, hospital supply alerts, and fleet status updates for incoming shifts
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
        >
          Post Announcement
        </Button>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-xs text-muted-foreground">Loading announcements...</div>
      ) : !items || items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-muted-foreground">
            No announcements or shift handovers posted yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className={item.pinned ? 'border-primary/40' : 'border-border'}>
              <CardHeader className="py-3 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {item.pinned && <Pin className="w-3.5 h-3.5 text-primary" />}
                  <CardTitle className="text-sm font-semibold">{item.title}</CardTitle>
                  <Badge
                    variant={
                      item.priority === 'urgent' ? 'danger' : item.priority === 'important' ? 'warning' : 'neutral'
                    }
                    className="text-[10px] uppercase"
                  >
                    {item.priority}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    {item.category.replace('_', ' ').toUpperCase()}
                  </Badge>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => pinMutation.mutate({ id: item.id, nextPinned: !item.pinned })}
                  >
                    <Pin className="w-3.5 h-3.5 mr-1" /> {item.pinned ? 'Unpin' : 'Pin'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-destructive"
                    onClick={() => deleteMutation.mutate(item.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-2">
                <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{item.content}</p>
                <div className="text-[11px] text-muted-foreground font-mono">
                  Posted by {item.authorName} • {format(new Date(item.createdAt), 'dd MMM yyyy HH:mm')}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Post Command Announcement / Handover"
        description="Pinned items appear on every medic's dashboard."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({ title, content, category, priority, pinned });
          }}
          className="space-y-4 text-xs"
        >
          {formError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 rounded-md text-destructive flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="font-medium block">Title *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pillbox ICU Full / All Hands Meeting" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium block">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md"
              >
                <option value="command_notice">Command Notice</option>
                <option value="shift_handover">Shift Handover</option>
                <option value="fleet_status">Fleet Status</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium block">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full px-2.5 py-2 bg-background border border-input rounded-md"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-medium block">Message *</label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              className="w-full px-3 py-2 bg-background/50 border border-input rounded-md"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="rounded border-border" />
            <span>Pin to Member Dashboard</span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" size="sm" isLoading={createMutation.isPending}>
              Publish
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

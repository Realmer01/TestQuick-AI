import React, { useState } from 'react'
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from '../ui/button'
import { Loader2, Settings2 } from 'lucide-react'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { UserRepo } from './WorkspaceBody'
import axios from 'axios'
import { isPublicUrl, TARGET_URL_HINT } from '@/lib/target-url'

type props = {
    repo: UserRepo,
    setReload: () => void;
}

const initialSettings = (repo: UserRepo) => ({
    // Don't prefill the old localhost default — it can't be reached from Browserbase
    targetDomain: isPublicUrl(repo?.targetDomain) ? repo.targetDomain! : '',
    globalInstruction: repo?.gloablInstruction || ''
});

function RepoSettings({ repo, setReload }: props) {

    const [isOpen, setIsOpen] = useState(false);
    const [repoSettings, setRepoSettings] = useState(initialSettings(repo));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleOpenChange = (open: boolean) => {
        // Start from the saved values each time the dialog opens
        if (open) {
            setRepoSettings(initialSettings(repo));
            setError(null);
        }
        setIsOpen(open);
    }

    const handleSaveSettings = async () => {
        setSaving(true);
        setError(null);
        try {
            await axios.post('/api/user-repo/settings', {
                repoId: repo.repoId,
                targetDomain: repoSettings.targetDomain.trim(),
                globalInstruction: repoSettings.globalInstruction,
            });
            setIsOpen(false);
            setReload();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to save settings. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button> <Settings2 className='h-4 w-4 mr-1' /> Project Config</Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className='flex gap-2 items-center'> <Settings2 className='text-primary' /> Project/Repo Settings</DialogTitle>
                    <DialogDescription>
                        Configure project-level defaults used during script generation and execution.
                    </DialogDescription>
                </DialogHeader>
                <div>
                    <div>
                        <label className='text-gray-500'>APP URL/DEFAULT WEBSITE</label>
                        <Input value={repoSettings?.targetDomain}
                            onChange={(e) => setRepoSettings({ ...repoSettings, targetDomain: e.target.value })}
                            placeholder='https://your-app.vercel.app' className='mt-1' />
                        <p className='text-xs text-gray-400'>The target address where automated headless browsers will connect and run test cases.</p>
                        {repoSettings.targetDomain && !isPublicUrl(repoSettings.targetDomain) && (
                            <p className='mt-1 text-xs text-amber-700'>{TARGET_URL_HINT}</p>
                        )}
                    </div>
                    <div className='mt-4'>
                        <label className='text-gray-500'>GLOBAL TEST INSTRUCTION</label>
                        <Textarea value={repoSettings?.globalInstruction}
                            onChange={(e) => setRepoSettings({ ...repoSettings, globalInstruction: e.target.value })}

                            placeholder='Instructions' className='mt-1' />
                        <p className='text-xs text-gray-400'>Include any authentication credentials, cookies, setup, or teardown instructions. These are automatically appended to Gemini's prompts.</p>
                    </div>
                    {error && (
                        <p role='alert' className='mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'>{error}</p>
                    )}
                </div>
                <DialogFooter className='gap-2'>
                    <DialogClose asChild>
                        <Button variant={'outline'}>Cancel</Button>
                    </DialogClose>
                    <Button onClick={handleSaveSettings} disabled={saving} className='gap-2'>
                        {saving && <Loader2 className='h-4 w-4 animate-spin' />}
                        {saving ? 'Saving…' : 'Save Config'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

export default RepoSettings

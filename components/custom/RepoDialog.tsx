import React, { useEffect, useMemo, useState } from 'react'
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
import axios from 'axios';
import { Input } from '../ui/input';
import { Check, Loader2, Lock, Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Repo = {
    id: number;
    name: string;
    full_name: string;
    private_: boolean;
    html_url: string;
    description: string;
    language: string;
    updated_at: string;
    default_branch: string;
    owner: string;
}

type Props = {
    setRefreshPage: (refresh: boolean) => void;
    // GitHub ids of repos already in the workspace — shown as "Added" and not selectable
    existingRepoIds?: number[];
}

function RepoDialog({ setRefreshPage, existingRepoIds = [] }: Props) {

    const [repoList, setRepoList] = useState<Repo[]>([]);
    const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [loadingRepos, setLoadingRepos] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Load repos the first time the dialog opens, not on every page render
    useEffect(() => {
        if (isOpen && repoList.length === 0) GetRepoList();
    }, [isOpen])

    const GetRepoList = async () => {
        setLoadingRepos(true);
        setError(null);
        try {
            const result = await axios.get('/api/github/repos');
            setRepoList(result.data);
        } catch (error: any) {
            setError(error.response?.data?.error || "Failed to load GitHub repositories");
        } finally {
            setLoadingRepos(false);
        }
    }

    const filteredRepoList = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();

        if (!q) return repoList;

        return repoList.filter(r => r.full_name.toLowerCase().includes(q));
    }, [searchTerm, repoList])

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open);
        if (!open) {
            setSelectedRepo(null);
            setSearchTerm('');
            setError(null);
        }
    }

    const SaveRepoToDB = async () => {
        if (!selectedRepo) return;

        setSaving(true);
        setError(null);
        try {
            await axios.post('/api/user-repo', {
                repoId: selectedRepo.id,
                name: selectedRepo.name,
                full_name: selectedRepo.full_name,
                private_: selectedRepo.private_,
                html_url: selectedRepo.html_url,
                description: selectedRepo.description,
                owner: selectedRepo.owner,
                updatedAt: selectedRepo.updated_at,
                language: selectedRepo.language,
                default_branch: selectedRepo.default_branch,
            });

            handleOpenChange(false);
            setRefreshPage(true);
        } catch (error: any) {
            setError(error.response?.data?.error || "Failed to add repository");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button className='h-10 gap-2 px-5'>
                    <Plus className='h-4 w-4' /> Add repository
                </Button>
            </DialogTrigger>
            <DialogContent className='sm:max-w-lg'>
                <DialogHeader>
                    <DialogTitle>Add repository</DialogTitle>
                    <DialogDescription>
                        Choose a repository from your GitHub account to generate tests for.
                    </DialogDescription>
                </DialogHeader>

                <div>
                    <div className='relative'>
                        <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400' />
                        <Input
                            placeholder='Search repositories'
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            className='h-10 pl-9'
                        />
                    </div>

                    <ul className='mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200'>
                        {loadingRepos ? (
                            <li className='flex items-center justify-center gap-2 py-10 text-sm text-slate-500'>
                                <Loader2 className='h-4 w-4 animate-spin' /> Loading repositories…
                            </li>
                        ) : filteredRepoList.length === 0 ? (
                            <li className='py-10 text-center text-sm text-slate-500'>
                                {searchTerm ? `No repositories match "${searchTerm}"` : 'No repositories found'}
                            </li>
                        ) : (
                            filteredRepoList.map((repo) => {
                                const added = existingRepoIds.includes(repo.id);
                                const selected = selectedRepo?.id === repo.id;

                                return (
                                    <li key={repo.id}>
                                        <button
                                            type='button'
                                            disabled={added}
                                            onClick={() => setSelectedRepo(repo)}
                                            className={cn(
                                                'flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors',
                                                selected ? 'bg-indigo-50' : 'hover:bg-slate-50',
                                                added && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                                            )}
                                        >
                                            <div className='min-w-0'>
                                                <div className='flex items-center gap-2'>
                                                    <span className='truncate font-medium text-slate-900'>{repo.full_name}</span>
                                                    {repo.private_ && <Lock className='h-3.5 w-3.5 shrink-0 text-slate-400' />}
                                                </div>
                                                {repo.language && <p className='mt-0.5 text-xs text-slate-500'>{repo.language}</p>}
                                            </div>
                                            {added ? (
                                                <span className='shrink-0 text-xs text-slate-500'>Added</span>
                                            ) : selected ? (
                                                <Check className='h-4 w-4 shrink-0 text-indigo-600' />
                                            ) : null}
                                        </button>
                                    </li>
                                );
                            })
                        )}
                    </ul>

                    {error && (
                        <p role='alert' className='mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'>{error}</p>
                    )}
                </div>

                <DialogFooter className='gap-2'>
                    <DialogClose asChild>
                        <Button variant='outline'>Cancel</Button>
                    </DialogClose>
                    <Button onClick={SaveRepoToDB} disabled={!selectedRepo || saving} className='gap-2'>
                        {saving && <Loader2 className='h-4 w-4 animate-spin' />}
                        Add repository
                    </Button>
                </DialogFooter>
            </DialogContent>

        </Dialog>
    )
}

export default RepoDialog

"use client"
import { UserDetailContext } from '@/context/UserDetailContext'
import React, { useContext, useEffect, useState } from 'react'
import { Button } from '../ui/button';
import EmptyWorkspace from './EmptyWorkspace';
import axios from 'axios';
import RepoDialog from './RepoDialog';
import UserRepoList from './UserRepoList';
import { AlertCircle, Github, X } from 'lucide-react';

export type UserRepo = {
    id: number;
    repoId: number;
    name: string;
    fullName: string;
    private: boolean;
    htmlUrl: string;
    description: string;
    userId: number;
    owner: string;
    updatedAt: string;
    language: string;
    defaultBranch: string;
    targetDomain?: string;
    gloablInstruction?: string;
}

type GithubStatus = 'loading' | 'connected' | 'disconnected';

// Errors the GitHub OAuth callback can redirect back with (?error=...)
const GITHUB_ERRORS: Record<string, string> = {
    missing_code: "GitHub didn't return an authorization code. Please try connecting again.",
    invalid_state: "The GitHub connection request expired or couldn't be verified. Please try again.",
    'token_exchange-failed': "We couldn't finish connecting to GitHub. Please try again.",
};

function WorkspaceBody() {

    const { userDetail } = useContext(UserDetailContext);
    const [githubStatus, setGithubStatus] = useState<GithubStatus>('loading');
    const [userRepoList, setUserRepoList] = useState<UserRepo[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        GetGithubStatus();

        // Surface OAuth errors, then clean the URL so a refresh doesn't show it again
        const error = new URLSearchParams(window.location.search).get('error');
        if (error) {
            setErrorMessage(GITHUB_ERRORS[error] || 'Something went wrong while connecting GitHub.');
            window.history.replaceState(null, '', window.location.pathname);
        }
    }, [])

    useEffect(() => {
        userDetail?.id && GetUserAddedRepoList();
    }, [userDetail?.id])

    const GetGithubStatus = async () => {
        try {
            const result = await axios.get('/api/github/token');
            setGithubStatus(result.data.connected ? 'connected' : 'disconnected');
        } catch {
            setGithubStatus('disconnected');
        }
    }

    const OnConnectGithub = () => {
        // Full page navigation: /api/github is a route handler that redirects to GitHub,
        // client-side router.push can't follow it and renders a 404 instead
        window.location.href = '/api/github';
    }

    // Only the first load shows the skeleton (loading starts true). Later refreshes update
    // in place, so an expanded repo stays open after saving its settings.
    const GetUserAddedRepoList = async () => {
        try {
            const result = await axios.get('/api/user-repo');
            setUserRepoList(result.data);
        } finally {
            setLoading(false);
        }
    }

    const connected = githubStatus === 'connected';
    const existingRepoIds = userRepoList.map((repo) => repo.repoId);

    return (
        <div>
            {/* Page header */}
            <div>
                <h1 className='font-serif text-4xl tracking-tight text-slate-900 sm:text-5xl'>Workspace</h1>
                <p className='mt-2 text-sm text-slate-500'>
                    Connect a repository, generate AI test cases, and run them on real cloud browsers.
                </p>
            </div>

            {/* OAuth error banner */}
            {errorMessage && (
                <div className='mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700'>
                    <AlertCircle className='mt-0.5 h-4 w-4 shrink-0' />
                    <p className='flex-1'>{errorMessage}</p>
                    <button onClick={() => setErrorMessage(null)} aria-label='Dismiss' className='text-red-400 hover:text-red-600'>
                        <X className='h-4 w-4' />
                    </button>
                </div>
            )}

            {/* GitHub connection */}
            <div className='mt-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between'>
                <div className='flex items-center gap-4'>
                    <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900'>
                        <Github className='h-5 w-5 text-white' />
                    </div>
                    <div>
                        <div className='flex items-center gap-2'>
                            <h2 className='font-medium text-slate-900'>GitHub</h2>
                            {githubStatus === 'connected' && (
                                <span className='inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200'>
                                    <span className='h-1.5 w-1.5 rounded-full bg-emerald-500' /> Connected
                                </span>
                            )}
                            {githubStatus === 'disconnected' && (
                                <span className='inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600'>
                                    Not connected
                                </span>
                            )}
                        </div>
                        <p className='mt-0.5 text-sm text-slate-500'>
                            {connected
                                ? 'Import repositories to generate and run tests.'
                                : 'Connect your GitHub account to import repositories.'}
                        </p>
                    </div>
                </div>

                {githubStatus === 'loading' ? (
                    <div className='h-10 w-40 animate-pulse rounded-lg bg-slate-100' />
                ) : connected ? (
                    <RepoDialog setRefreshPage={() => GetUserAddedRepoList()} existingRepoIds={existingRepoIds} />
                ) : (
                    <Button onClick={OnConnectGithub} className='h-10 gap-2 px-5'>
                        <Github className='h-4 w-4' /> Connect GitHub
                    </Button>
                )}
            </div>

            {/* Repositories */}
            {loading ? (
                <div className='mt-10'>
                    <div className='mb-4 h-4 w-28 animate-pulse rounded bg-slate-200' />
                    {[1, 2, 3].map((item) => (
                        <div key={item} className='mb-4 h-20 w-full animate-pulse rounded-2xl bg-slate-100' />
                    ))}
                </div>
            ) : userRepoList?.length === 0 ? (
                <EmptyWorkspace
                    githubConnected={connected}
                    onConnectGithub={OnConnectGithub}
                    onRepoAdded={() => GetUserAddedRepoList()}
                />
            ) : (
                <UserRepoList repoList={userRepoList} setReload={() => GetUserAddedRepoList()} />
            )}
        </div>
    )
}

export default WorkspaceBody

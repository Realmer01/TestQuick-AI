import React from 'react'
import { Button } from '../ui/button'
import { FolderGit2, Github, Sparkles } from 'lucide-react'
import RepoDialog from './RepoDialog'

const STEPS = [
    { icon: Github, title: 'Connect GitHub', desc: 'Authorize read access to your repositories.' },
    { icon: FolderGit2, title: 'Add a repository', desc: 'Pick the Next.js project you want to test.' },
    { icon: Sparkles, title: 'Generate & run', desc: 'AI writes Playwright tests and runs them on Browserbase.' },
];

type Props = {
    githubConnected: boolean;
    onConnectGithub: () => void;
    onRepoAdded: () => void;
}

function EmptyWorkspace({ githubConnected, onConnectGithub, onRepoAdded }: Props) {
    return (
        <div className='mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm'>
            <div className='mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 ring-1 ring-indigo-100'>
                <FolderGit2 className='h-7 w-7 text-indigo-500' />
            </div>

            <h2 className='mt-5 text-xl font-semibold text-slate-900'>
                {githubConnected ? 'No repositories yet' : 'Get started in three steps'}
            </h2>
            <p className='mx-auto mt-2 max-w-md text-sm text-slate-500'>
                {githubConnected
                    ? 'Add a repository from your GitHub account to generate and run AI test cases.'
                    : 'Connect GitHub, add a repository, and let AI generate and run your end-to-end tests.'}
            </p>

            {!githubConnected && (
                <ol className='mx-auto mt-8 grid max-w-3xl gap-3 text-left sm:grid-cols-3'>
                    {STEPS.map((step, index) => (
                        <li key={step.title} className='rounded-xl border border-slate-200 bg-slate-50/60 p-4'>
                            <div className='flex items-center gap-2'>
                                <span className='flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500 text-xs font-semibold text-white'>
                                    {index + 1}
                                </span>
                                <step.icon className='h-4 w-4 text-indigo-500' />
                            </div>
                            <h3 className='mt-3 text-sm font-medium text-slate-900'>{step.title}</h3>
                            <p className='mt-1 text-xs leading-relaxed text-slate-500'>{step.desc}</p>
                        </li>
                    ))}
                </ol>
            )}

            <div className='mt-8 flex justify-center'>
                {githubConnected ? (
                    <RepoDialog setRefreshPage={onRepoAdded} />
                ) : (
                    <Button onClick={onConnectGithub} className='h-10 gap-2 px-5'>
                        <Github className='h-4 w-4' /> Connect GitHub
                    </Button>
                )}
            </div>
        </div>
    )
}

export default EmptyWorkspace

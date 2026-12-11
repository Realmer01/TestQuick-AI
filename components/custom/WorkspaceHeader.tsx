"use client";

import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useContext } from 'react'
import { UserDetailContext } from '@/context/UserDetailContext'
import { Coins } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
    { label: 'Home', href: '/' },
    { label: 'Workspace', href: '/workspace' },
];

function WorkspaceHeader() {
    const { userDetail } = useContext(UserDetailContext);
    const pathname = usePathname();

    return (
        <header className='sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md'>
            <div className='mx-auto flex h-16 max-w-6xl items-center justify-between px-6'>
                {/* Logo — same mark as the landing page */}
                <Link href='/' className='flex items-center gap-2.5'>
                    <span className='flex h-8 w-8 items-center justify-center rounded-[9px] bg-linear-to-br from-indigo-600 to-indigo-500 text-base shadow-md shadow-indigo-500/30'>
                        ⚡
                    </span>
                    <span className='text-base font-semibold tracking-tight text-slate-900'>TestQuickAI</span>
                    <span className='rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-500'>
                        AI
                    </span>
                </Link>

                {/* Menu */}
                <nav className='hidden items-center gap-1 sm:flex'>
                    {NAV_LINKS.map((link) => {
                        const active = pathname === link.href;
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={cn(
                                    'rounded-lg px-3.5 py-1.5 text-sm transition-colors',
                                    active
                                        ? 'bg-indigo-50 font-medium text-indigo-600'
                                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                                )}
                            >
                                {link.label}
                            </Link>
                        );
                    })}
                </nav>

                {/* Credits & account */}
                <div className='flex items-center gap-3'>
                    {userDetail && (
                        <div className='flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700'>
                            <Coins className='h-4 w-4 text-indigo-500' />
                            {Number(userDetail.credits).toLocaleString()}
                            <span className='hidden sm:inline'>credits</span>
                        </div>
                    )}
                    <UserButton />
                </div>
            </div>
        </header>
    )
}

export default WorkspaceHeader

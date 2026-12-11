import React, { useContext, useState } from 'react'
import { UserRepo } from './WorkspaceBody'
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion"
import { CheckCircle2, Github, Link2Icon, ListChecks, Loader2, Loader2Icon, Sparkles, TrendingUp, XCircle } from 'lucide-react'
import { Button } from '../ui/button'
import axios from 'axios'
import { UserDetailContext } from '@/context/UserDetailContext'
import TestCaseList from './TestCaseList'
import RepoSettings from './RepoSettings'
import { isPublicUrl } from '@/lib/target-url'
type props = {
    repoList: UserRepo[],
    setReload: () => void;
}

export type TestCase = {
    id: number;
    title: string;
    description: string;
    type: string;
    repoId: number;
    targetFiles: string[];
    expectedResult: string;
    repoName: string;
    repoOwner: string;
    targetRoute: string;
    status: string;
    browserbaseScript: string;
}

type StatusData = {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    passRate: number;
}

function UserRepoList({ repoList, setReload }: props) {

    const [statusData, setStatusData] = useState<StatusData>({
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        passRate: 0
    });


    const { userDetail, setUserDetail } = useContext(UserDetailContext);
    const [loading, setLoading] = useState(false);
    const [testCaseLoading, setTestCaseLoading] = useState(false);
    const [testCases, setTestCases] = useState<TestCase[]>([]);
    const [generateError, setGenerateError] = useState<string | null>(null);
    const handleGenerateTestCases = async (repo: UserRepo) => {
        setLoading(true);
        setGenerateError(null);
        try {
            // Implement the logic to call the API route to generate test cases for the selected repository
            const result = await axios.post('/api/generate-test-cases', {
                repoId: repo?.repoId,
                owner: repo.owner,
                repo: repo.name,
                branch: repo.defaultBranch,
            });

            if (result.data.credits !== undefined) {
                setUserDetail({ ...userDetail, credits: result.data.credits });
            }
            
            // Reload test cases after generation (in place, so existing tests stay visible)
            await GetTestCases(repo.repoId, true);
        } catch (error: any) {
            setGenerateError(error.response?.data?.error || "Failed to generate test cases. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    // silent: refresh in place (after a run, edit or generation) instead of blanking the list
    const GetTestCases = async (repoId: number, silent = false) => {
        if (!silent) {
            setTestCaseLoading(true);
            setTestCases([]);
            setGenerateError(null);
        }
        try {
            const result = await axios.get(`/api/test-cases?repoId=${repoId}`);
            const userTestCases = result.data as TestCase[];
            const passedTests = userTestCases?.filter(testCase => testCase.status == 'passed').length || 0;
            const failedTests = userTestCases?.filter(testCase => testCase.status == 'failed').length || 0;
            const passRate = userTestCases?.length ? Math.round((passedTests / userTestCases.length) * 100) : 0;

            setStatusData({
                totalTests: result.data.length,
                passedTests: passedTests,
                failedTests: failedTests,
                passRate: passRate
            })

            setTestCases(result.data);
        } finally {
            setTestCaseLoading(false);
        }
    }

    return (
        <div className='mt-10'>
            <div className='mb-4 flex items-center justify-between'>
                <h2 className='text-xs font-semibold uppercase tracking-wider text-slate-500'>Repositories</h2>
                <span className='text-xs text-slate-400'>{repoList.length} connected</span>
            </div>
            <Accordion type="single" collapsible
                onValueChange={(value) => value && GetTestCases(Number(value))}
            >
                {repoList.map((repo) => (

                    <AccordionItem key={repo.id} value={(repo.repoId).toString()} className='mb-4 rounded-2xl border border-slate-200 bg-white px-5 shadow-sm'>
                        <AccordionTrigger className='hover:no-underline'>
                            <div className='flex items-center gap-4'>
                                <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900'>
                                    <Github className='h-5 w-5 text-white' />
                                </div>
                                <div className='flex flex-col items-start gap-0.5'>
                                    <h3 className='font-medium text-slate-900'>{repo.fullName}</h3>
                                    <p className='text-xs font-normal text-slate-500'>
                                        {[repo.defaultBranch, repo.language].filter(Boolean).join('  •  ')}
                                    </p>
                                </div>

                            </div>

                        </AccordionTrigger>

                        <AccordionContent>
                            <div className='pt-4 space-y-5'>

                                <div className='flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between'>
                                    <div className='flex min-w-0 items-center gap-3'>
                                        <Link2Icon className='h-4 w-4 shrink-0 text-primary' />
                                        <span className='text-slate-600'>Target domain</span>
                                        {isPublicUrl(repo?.targetDomain)
                                            ? <span className='truncate rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-primary'>{repo.targetDomain}</span>
                                            : <span className='rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-700'>Not set — add a public URL in Project Config</span>}
                                    </div>
                                    <RepoSettings repo={repo} setReload={setReload} />
                                </div>
                                <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>

                                    <StatusCard
                                        title="Total Tests"
                                        value={statusData?.totalTests}
                                        icon={<ListChecks className='h-5 w-5 text-blue-600' />}
                                        bgColor="bg-blue-50"
                                    />

                                    <StatusCard
                                        title="Passed"
                                        value={statusData?.passedTests}
                                        icon={<CheckCircle2 className='h-5 w-5 text-green-600' />}
                                        bgColor="bg-green-50"
                                    />

                                    <StatusCard
                                        title="Failed"
                                        value={statusData?.failedTests}
                                        icon={<XCircle className='h-5 w-5 text-red-600' />}
                                        bgColor="bg-red-50"
                                    />

                                    <StatusCard
                                        title="Pass Rate"
                                        value={`${statusData?.passRate}%`}
                                        icon={<TrendingUp className='h-5 w-5 text-purple-600' />}
                                        bgColor="bg-purple-50"
                                    />
                                </div>

                                {generateError && (
                                    <p role='alert' className='rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700'>{generateError}</p>
                                )}

                                {!testCaseLoading && testCases.length > 0
                                    && <TestCaseList testCases={testCases} onReload={(repoId: number) => GetTestCases(repoId, true)}
                                        repository={repo}
                                        onGenerateMore={() => handleGenerateTestCases(repo)}
                                        generating={loading}
                                    />}

                                {testCaseLoading ?
                                    <h2 className='flex gap-3 items-center'> <Loader2Icon className='animate-spin' /> Please Wait... </h2>
                                    :
                                    testCases?.length == 0 && <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4 border rounded-xl p-4 bg-gray-50'>
                                        <div>
                                            <h3 className='font-medium'>
                                                {loading ? 'Generating test cases — this can take up to a minute…' :
                                                    'Generate AI Test Cases'}</h3>
                                            <p className='text-sm text-gray-500 mt-1'>
                                                Analyze this repository and generate automated test cases using AI (200 credits).
                                            </p>
                                        </div>

                                        <Button className='gap-2'
                                            disabled={loading}
                                            onClick={() => handleGenerateTestCases(repo)}>
                                            {loading ? <Loader2 className='animate-spin' /> : <Sparkles className='h-4 w-4' />}
                                            Generate Test Cases
                                        </Button>
                                    </div>}
                            </div>
                        </AccordionContent>

                    </AccordionItem>

                ))}
            </Accordion>
        </div>
    )
}

export default UserRepoList



function StatusCard({
    title,
    value,
    icon,
    bgColor
}: {
    title: string
    value: string | number
    icon: React.ReactNode
    bgColor: string
}) {
    return (
        <div className='flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4'>
            <div>
                <p className='text-sm text-slate-500'>{title}</p>
                <h3 className='mt-1 text-2xl font-semibold text-slate-900'>{value}</h3>
            </div>

            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${bgColor}`}>
                {icon}
            </div>
        </div>
    )
}

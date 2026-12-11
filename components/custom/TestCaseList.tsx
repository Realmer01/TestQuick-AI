import React, { useEffect, useState } from 'react'
import { TestCase } from './UserRepoList'
import { Checkbox } from '../ui/checkbox'
import { Badge } from '../ui/badge'
import { Loader2, Play, RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '../ui/button'
import TestCaseSettingDialog from './TestCaseSettingDialog'
import TestExecutionModal from './TestCaseExecutionModel'

type Props = {
    testCases: TestCase[],
    onReload: any,
    repository: any,
    onGenerateMore: () => void,
    generating: boolean,
}
function TestCaseList({ testCases, onReload, repository, onGenerateMore, generating }: Props) {

    const [selectedTestCases, setSelectedTestCases] = useState<TestCase[]>([]);

    const [isModelOpen, setIsModelOpen] = useState(false);

    // The list refreshes in place after runs/edits — keep the selection pointing at the
    // fresh objects (latest status/script) and drop tests that no longer exist
    useEffect(() => {
        setSelectedTestCases((prev) =>
            prev
                .map((selected) => testCases.find((testCase) => testCase.id === selected.id))
                .filter((testCase): testCase is TestCase => Boolean(testCase))
        );
    }, [testCases]);
    const handleSelectedTestCase = (checked: boolean | string, testCase: TestCase) => {

        if (checked) {
            setSelectedTestCases((prev: any) => [...prev, testCase])
        }
        else {
            setSelectedTestCases((prev: any) => prev.filter((item: any) => item.id !== testCase.id))
        }
    }

    return (
        <div>
            <div className='flex items-center justify-between'>
                <h2 className='font-medium text-primary'>Generated Test Cases</h2>
                <div className='flex items-center gap-2'>
                    <Button size={'sm'} variant={'outline'} disabled={generating} onClick={onGenerateMore}
                        title='Generate additional test cases (200 credits)'>
                        {generating ? <Loader2 className='h-3 w-3 mr-1 animate-spin' /> : <Sparkles className='h-3 w-3 mr-1' />}
                        {generating ? 'Generating…' : 'Generate more'}
                    </Button>
                    <Button size={'sm'} onClick={() => onReload(repository?.repoId)} > <RefreshCw className='h-3 w-3 mr-1' /> Refresh </Button>
                </div>
            </div>
            <div className='border rounded-md mt-3'>
                {testCases.map((testCase) => (
                    <div key={testCase.id} className='p-4 border-b flex items-center justify-between'>
                        <div className='flex gap-3 items-center'>
                            <Checkbox
                                checked={selectedTestCases?.some((item: any) => item.id == testCase?.id)}
                                onCheckedChange={(checked) => handleSelectedTestCase(checked, testCase)} />
                            <div>
                                <h2>{testCase?.title}</h2>
                                <p className='text-xs text-gray-500'>{testCase?.description}</p>
                            </div>
                        </div>
                        <div className='gap-4 flex items-center'>
                            <Badge variant={'secondary'} >{testCase?.type}</Badge>
                            {testCase?.status == 'failed' && <Badge variant={'destructive'} className='text-red-200 font-normal'>{testCase?.status}</Badge>}
                            {testCase?.status == 'passed' && <Badge variant={'default'} className='text-green-200 font-normal bg-green-700'>{testCase?.status}</Badge>}
                            {testCase?.status == 'running' && <Badge variant={'default'} className='text-yellow-200 font-normal bg-yellow-700'>{testCase?.status}</Badge>}
                            {testCase?.status == 'generated' && <Badge variant={'secondary'} >{'Pending'}</Badge>}

                            <TestCaseSettingDialog testCase={testCase} setReload={() => onReload(repository?.repoId)} />

                        </div>
                    </div>
                ))}
                <div className='p-4 flex items-center justify-between bg-gray-100'>
                    <h2>Run Selected Test Case</h2>
                    <Button disabled={selectedTestCases?.length == 0} onClick={() => setIsModelOpen(true)}> <Play className='h-4 w-4 mr-2' />Run Test Cases</Button>
                </div>
            </div>

            <TestExecutionModal
                testCases={selectedTestCases}
                repository={repository}
                isOpen={isModelOpen}
                onClose={() => { setIsModelOpen(false); onReload(repository?.repoId) }}
            />
        </div>
    )
}

export default TestCaseList
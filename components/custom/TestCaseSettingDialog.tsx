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
import { Loader2, SettingsIcon } from 'lucide-react'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { TestCase } from './UserRepoList'
import axios from 'axios'

type props = {
    testCase?: TestCase,
    setReload: any
}

const initialForm = (testCase?: TestCase) => ({
    title: testCase?.title || '',
    description: testCase?.description || '',
    targetRoute: testCase?.targetRoute || '',
    expectedResult: testCase?.expectedResult || ''
});

function TestCaseSettingDialog({ testCase, setReload }: props) {

    const [isOpen, setIsOpen] = useState(false);
    const [formTestCase, setFormTestCase] = useState(initialForm(testCase));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleOpenChange = (open: boolean) => {
        // Start from the latest saved values each time the dialog opens
        if (open) {
            setFormTestCase(initialForm(testCase));
            setError(null);
        }
        setIsOpen(open);
    }

    const handleInputChange = (fieldName: string, value: string) => {

        setFormTestCase((prev) => ({
            ...prev,
            [fieldName]: value
        }))
    }

    const updateCase = async () => {
        setSaving(true);
        setError(null);
        try {
            await axios.post('/api/test-cases/settings', {
                ...formTestCase,
                testCaseId: testCase?.id
            });
            setIsOpen(false);
            setReload();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to update the test case. Please try again.');
        } finally {
            setSaving(false);
        }
    }


    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button size={'icon'} variant={'outline'} aria-label='Edit test case'>
                    <SettingsIcon className='h-4 w-4' />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Edit Testing Requirements</DialogTitle>
                    <DialogDescription>
                        Saving changes clears the pre-generated script and previous result, so the next run writes a fresh script.
                    </DialogDescription>
                </DialogHeader>

                <div>
                    <div className='mt-1'>
                        <label className='text-gray-500'>TEST TITLE</label>
                        <Input value={formTestCase?.title}
                            onChange={(event) => handleInputChange('title', event?.target?.value)}
                            placeholder='Test Title' className='mt-1' />
                    </div>
                    <div className='mt-5'>
                        <label className='text-gray-500'>DESCRIPTION/ACTION</label>
                        <Textarea
                            onChange={(event) => handleInputChange('description', event?.target?.value)}
                            value={formTestCase?.description} placeholder='Description' className='mt-1' />
                    </div>
                    <div className='mt-5'>
                        <label className='text-gray-500'>TARGET ROUTE/PATH</label>
                        <Input value={formTestCase?.targetRoute}
                            onChange={(event) => handleInputChange('targetRoute', event?.target?.value)}
                            placeholder='Target Route' className='mt-1' />
                    </div>
                    <div className='mt-5'>
                        <label className='text-gray-500'>EXPECTED RESULT</label>
                        <Textarea value={formTestCase?.expectedResult}
                            onChange={(event) => handleInputChange('expectedResult', event?.target?.value)}
                            placeholder='Expected Result' className='mt-1' />
                    </div>
                    {error && (
                        <p role='alert' className='mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700'>{error}</p>
                    )}
                </div>
                <DialogFooter className='gap-2'>
                    <DialogClose asChild>
                        <Button variant={'outline'}>Cancel</Button>
                    </DialogClose>
                    <Button onClick={updateCase} disabled={saving} className='gap-2'>
                        {saving && <Loader2 className='h-4 w-4 animate-spin' />}
                        {saving ? 'Saving…' : 'Update Case'}
                    </Button>
                </DialogFooter>
            </DialogContent>

        </Dialog>
    )
}

export default TestCaseSettingDialog

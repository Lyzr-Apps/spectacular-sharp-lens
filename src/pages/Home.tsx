/**
 * Healthcare Utilization & Care Management Application
 *
 * SCREENS:
 * 1. Dashboard - Metrics, pending cases, activity timeline
 * 2. Case Review - Input form + AI-powered analysis results
 * 3. Case History - Searchable table with filters
 */

import { useState, useMemo } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  LayoutDashboard,
  FileText,
  History,
  Plus,
  Search,
  Filter,
  Download,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Loader2,
  User,
  Calendar,
  Activity,
  Send,
  RotateCw
} from 'lucide-react'
import { cn } from '@/lib/utils'

// =============================================================================
// TYPES based on ACTUAL test responses
// =============================================================================

interface ClinicalGuideline {
  guideline_name: string
  reference_id: string
  criteria_met: boolean
  notes: string
}

interface ClinicalGuidelinesFindings {
  guideline_compliance: string
  medical_necessity: string
  applicable_guidelines?: ClinicalGuideline[]
  medical_necessity_determination?: string
  coverage_policy_reference?: string
  evidence_level?: string
  supporting_rationale?: string
  recommendations?: string[]
}

interface PatientAssessmentFindings {
  medical_necessity: string
  appropriateness: string
  patient_summary?: {
    demographics: string
    primary_diagnosis: string
    secondary_diagnoses: string[]
  }
  treatment_history?: {
    prior_treatments: string[]
    current_medications: string[]
    relevant_procedures: string[]
  }
  medical_necessity_assessment?: string
  appropriateness_of_care?: string
  risk_factors?: string[]
  clinical_findings?: string
  recommendations?: string[]
}

interface AuthorizationCriteria {
  criteria_met: string[]
  criteria_not_met: string[]
  missing_documentation: string[]
}

interface AuthorizationFindings {
  decision: string
  rationale: string
  authorization_decision?: string
  decision_rationale?: string
  prior_auth_required?: boolean
  authorization_criteria?: AuthorizationCriteria
  appeal_pathway?: {
    appeal_available: boolean
    appeal_deadline: string
    appeal_instructions: string
  }
  additional_requirements?: string[]
  estimated_processing_time?: string
  recommendations?: string[]
}

interface CareManagementResponse {
  case_id: string
  overall_decision: string
  decision_summary: string
  clinical_guidelines_findings: ClinicalGuidelinesFindings
  patient_assessment_findings: PatientAssessmentFindings
  authorization_findings: AuthorizationFindings
  aggregated_recommendations: string[]
  next_steps: string[]
  notifications_sent: string[]
}

interface CaseHistoryItem {
  id: string
  date: string
  patient_name: string
  patient_id: string
  diagnosis: string
  service: string
  decision: string
  reviewer: string
  summary: string
}

// =============================================================================
// CONSTANTS
// =============================================================================

const AGENT_IDS = {
  careManagementCoordinator: "696129dfc57d451439d4c32d",
  clinicalGuidelines: "6961298ac57d451439d4c302",
  patientAssessment: "696129a05e0239738a839291",
  authorization: "696129b45e0239738a839298"
}

const SERVICES = [
  'Physical Therapy',
  'Occupational Therapy',
  'Speech Therapy',
  'Home Health Care',
  'Durable Medical Equipment',
  'Skilled Nursing Facility',
  'Inpatient Rehabilitation',
  'Mental Health Counseling',
  'Substance Abuse Treatment',
  'Diagnostic Imaging (MRI/CT)',
  'Surgery - Elective',
  'Surgery - Emergency'
]

const SAMPLE_CASES: CaseHistoryItem[] = [
  {
    id: 'CASE-001',
    date: '2024-06-21',
    patient_name: 'John Doe',
    patient_id: 'P-12345',
    diagnosis: 'M54.5 - Low back pain',
    service: 'Physical Therapy',
    decision: 'approved',
    reviewer: 'Dr. Smith',
    summary: 'Approved 12 sessions of PT for chronic low back pain. Patient failed conservative treatment.'
  },
  {
    id: 'CASE-002',
    date: '2024-06-20',
    patient_name: 'Jane Smith',
    patient_id: 'P-12346',
    diagnosis: 'I10 - Essential hypertension',
    service: 'Home Health Care',
    decision: 'pending',
    reviewer: 'Dr. Johnson',
    summary: 'Pending additional documentation for home health monitoring services.'
  },
  {
    id: 'CASE-003',
    date: '2024-06-19',
    patient_name: 'Robert Johnson',
    patient_id: 'P-12347',
    diagnosis: 'E11.9 - Type 2 diabetes',
    service: 'Durable Medical Equipment',
    decision: 'approved',
    reviewer: 'Dr. Williams',
    summary: 'Approved continuous glucose monitoring system. Medical necessity documented.'
  },
  {
    id: 'CASE-004',
    date: '2024-06-18',
    patient_name: 'Emily Davis',
    patient_id: 'P-12348',
    diagnosis: 'M17.11 - Unilateral primary osteoarthritis, right knee',
    service: 'Surgery - Elective',
    decision: 'denied',
    reviewer: 'Dr. Brown',
    summary: 'Denied knee replacement. Patient has not exhausted conservative treatment options.'
  },
  {
    id: 'CASE-005',
    date: '2024-06-17',
    patient_name: 'Michael Wilson',
    patient_id: 'P-12349',
    diagnosis: 'F41.1 - Generalized anxiety disorder',
    service: 'Mental Health Counseling',
    decision: 'approved',
    reviewer: 'Dr. Martinez',
    summary: 'Approved 8 sessions of cognitive behavioral therapy. Meets medical necessity criteria.'
  }
]

// =============================================================================
// NAVIGATION COMPONENT
// =============================================================================

type Screen = 'dashboard' | 'case-review' | 'case-history'

function Navigation({ currentScreen, onNavigate }: { currentScreen: Screen; onNavigate: (screen: Screen) => void }) {
  const navItems = [
    { id: 'dashboard' as Screen, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'case-review' as Screen, label: 'Case Review', icon: FileText },
    { id: 'case-history' as Screen, label: 'Case History', icon: History }
  ]

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-xl font-bold text-blue-900">Care Management</h1>
        <p className="text-xs text-gray-500 mt-1">Utilization Review System</p>
      </div>

      <nav className="flex-1 p-4">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = currentScreen === item.id
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-50 text-blue-900"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            )
          })}
        </div>
      </nav>

      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
            <User className="w-4 h-4 text-blue-900" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">Care Manager</p>
            <p className="text-xs text-gray-500 truncate">manager@health.org</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// DASHBOARD SCREEN
// =============================================================================

function DashboardScreen({ onNewCase }: { onNewCase: () => void }) {
  const metrics = [
    { label: 'Cases Pending', value: '12', change: '+2', trend: 'up', icon: Clock, color: 'amber' },
    { label: 'Approved Today', value: '8', change: '+3', trend: 'up', icon: CheckCircle, color: 'green' },
    { label: 'Denial Rate', value: '15%', change: '-2%', trend: 'down', icon: XCircle, color: 'red' },
    { label: 'Avg Turnaround', value: '1.8d', change: '-0.3d', trend: 'down', icon: Activity, color: 'blue' }
  ]

  const pendingCases = SAMPLE_CASES.filter(c => c.decision === 'pending')
  const recentActivity = SAMPLE_CASES.slice(0, 5)

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-gray-500 mt-1">Overview of utilization review activities</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {metrics.map((metric) => {
            const Icon = metric.icon
            const TrendIcon = metric.trend === 'up' ? TrendingUp : TrendingDown
            const trendColor = metric.color === 'amber' ? 'text-amber-600' : metric.trend === 'up' ? 'text-green-600' : 'text-red-600'

            return (
              <Card key={metric.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">{metric.label}</CardTitle>
                  <Icon className={cn("w-4 h-4", `text-${metric.color}-600`)} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-gray-900">{metric.value}</div>
                  <div className="flex items-center gap-1 mt-1">
                    <TrendIcon className={cn("w-3 h-3", trendColor)} />
                    <span className={cn("text-xs font-medium", trendColor)}>{metric.change}</span>
                    <span className="text-xs text-gray-500">vs last week</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Pending Cases</CardTitle>
                  <CardDescription>Cases requiring review and decision</CardDescription>
                </div>
                <Button onClick={onNewCase} size="sm">
                  <Plus className="w-4 h-4 mr-2" />
                  New Case Review
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient ID</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Days Pending</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingCases.length > 0 ? (
                    pendingCases.map((caseItem) => (
                      <TableRow key={caseItem.id}>
                        <TableCell className="font-medium">{caseItem.patient_id}</TableCell>
                        <TableCell>{caseItem.service}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-amber-700 border-amber-300">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            High
                          </Badge>
                        </TableCell>
                        <TableCell>2 days</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={onNewCase}>
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-gray-500 py-8">
                        No pending cases
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest case decisions</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-4">
                  {recentActivity.map((activity) => (
                    <div key={activity.id} className="flex gap-3">
                      <div className="mt-1">
                        {activity.decision === 'approved' && (
                          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          </div>
                        )}
                        {activity.decision === 'denied' && (
                          <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                            <XCircle className="w-4 h-4 text-red-600" />
                          </div>
                        )}
                        {activity.decision === 'pending' && (
                          <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                            <Clock className="w-4 h-4 text-amber-600" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">{activity.patient_name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{activity.service}</p>
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(activity.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// CASE REVIEW SCREEN
// =============================================================================

function CaseReviewScreen() {
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<CareManagementResponse | null>(null)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    clinical: true,
    patient: true,
    authorization: true,
    recommendations: true,
    nextSteps: true
  })

  // Form state
  const [patientName, setPatientName] = useState('')
  const [patientAge, setPatientAge] = useState('')
  const [patientId, setPatientId] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [service, setService] = useState('')
  const [clinicalNotes, setClinicalNotes] = useState('')

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  const handleAnalyze = async () => {
    if (!patientName || !diagnosis || !service || !clinicalNotes) {
      alert('Please fill in all required fields')
      return
    }

    setLoading(true)
    setResponse(null)

    const message = `Patient: ${patientName}, Age ${patientAge}, ID: ${patientId}, Diagnosis: ${diagnosis}, Requested Service: ${service}, Clinical Notes: ${clinicalNotes}`

    try {
      const result = await callAIAgent(message, AGENT_IDS.careManagementCoordinator)

      if (result.success && result.response.status === 'success') {
        setResponse(result.response.result as CareManagementResponse)
      } else {
        alert(`Error: ${result.error || 'Failed to analyze case'}`)
      }
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setLoading(false)
    }
  }

  const handleClear = () => {
    setPatientName('')
    setPatientAge('')
    setPatientId('')
    setDiagnosis('')
    setService('')
    setClinicalNotes('')
    setResponse(null)
  }

  const getDecisionColor = (decision: string) => {
    const d = decision.toLowerCase()
    if (d === 'approved') return 'bg-green-100 text-green-800 border-green-300'
    if (d === 'denied') return 'bg-red-100 text-red-800 border-red-300'
    return 'bg-amber-100 text-amber-800 border-amber-300'
  }

  return (
    <div className="flex-1 overflow-hidden flex">
      <div className="w-1/2 border-r border-gray-200 overflow-auto">
        <div className="p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Case Review</h2>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Patient Demographics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="patient-name">Patient Name *</Label>
                    <Input
                      id="patient-name"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="e.g., John Doe"
                    />
                  </div>
                  <div>
                    <Label htmlFor="patient-age">Age *</Label>
                    <Input
                      id="patient-age"
                      type="number"
                      value={patientAge}
                      onChange={(e) => setPatientAge(e.target.value)}
                      placeholder="e.g., 45"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="patient-id">Patient ID</Label>
                  <Input
                    id="patient-id"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    placeholder="e.g., P-12345"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Clinical Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="diagnosis">Diagnosis (ICD-10) *</Label>
                  <Input
                    id="diagnosis"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g., ICD-10 M54.5 (Low back pain)"
                  />
                </div>
                <div>
                  <Label htmlFor="service">Requested Service *</Label>
                  <Select value={service} onValueChange={setService}>
                    <SelectTrigger id="service">
                      <SelectValue placeholder="Select service..." />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICES.map((svc) => (
                        <SelectItem key={svc} value={svc}>
                          {svc}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="clinical-notes">Clinical Notes *</Label>
                  <Textarea
                    id="clinical-notes"
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    placeholder="Enter clinical history, exam findings, treatment history, etc."
                    rows={8}
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button onClick={handleAnalyze} disabled={loading} className="flex-1 bg-blue-900 hover:bg-blue-800">
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Activity className="w-4 h-4 mr-2" />
                    Analyze Case
                  </>
                )}
              </Button>
              <Button onClick={handleClear} variant="outline" disabled={loading}>
                <RotateCw className="w-4 h-4 mr-2" />
                Clear Form
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-1/2 bg-gray-50 overflow-auto">
        <div className="p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Analysis Results</h2>

          {loading && (
            <div className="flex items-center justify-center py-16">
              <div className="text-center">
                <Loader2 className="w-12 h-12 text-blue-900 animate-spin mx-auto mb-4" />
                <p className="text-gray-600">AI agents analyzing case...</p>
              </div>
            </div>
          )}

          {!loading && !response && (
            <div className="text-center py-16">
              <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">Analysis results will appear here</p>
              <p className="text-sm text-gray-400 mt-2">Complete the form and click Analyze Case</p>
            </div>
          )}

          {response && (
            <div className="space-y-4">
              <Card className="border-2 border-blue-900">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Overall Decision</CardTitle>
                    <Badge className={cn("text-sm font-semibold border", getDecisionColor(response.overall_decision))}>
                      {response.overall_decision.toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-700">{response.decision_summary}</p>
                  {response.case_id && (
                    <p className="text-xs text-gray-500 mt-2">Case ID: {response.case_id}</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="cursor-pointer" onClick={() => toggleSection('clinical')}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Clinical Guidelines Findings</CardTitle>
                    {expandedSections.clinical ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </div>
                </CardHeader>
                {expandedSections.clinical && (
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-sm font-medium text-gray-700">Guideline Compliance:</p>
                      <Badge variant="outline" className="mt-1">
                        {response.clinical_guidelines_findings.guideline_compliance}
                      </Badge>
                    </div>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-2">Medical Necessity:</p>
                      <p className="text-sm text-gray-600">{response.clinical_guidelines_findings.medical_necessity}</p>
                    </div>
                    {response.clinical_guidelines_findings.applicable_guidelines &&
                     response.clinical_guidelines_findings.applicable_guidelines.length > 0 && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Applicable Guidelines:</p>
                          <div className="space-y-2">
                            {response.clinical_guidelines_findings.applicable_guidelines.map((guideline, i) => (
                              <div key={i} className="bg-gray-50 p-3 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="text-sm font-medium text-gray-900">{guideline.guideline_name}</p>
                                  {guideline.criteria_met && (
                                    <Badge className="bg-green-100 text-green-800">Met</Badge>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500 mb-1">Ref: {guideline.reference_id}</p>
                                <p className="text-xs text-gray-600">{guideline.notes}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                )}
              </Card>

              <Card>
                <CardHeader className="cursor-pointer" onClick={() => toggleSection('patient')}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Patient Assessment Findings</CardTitle>
                    {expandedSections.patient ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </div>
                </CardHeader>
                {expandedSections.patient && (
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-700">Medical Necessity:</p>
                        <Badge variant="outline" className="mt-1">
                          {response.patient_assessment_findings.medical_necessity}
                        </Badge>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-700">Appropriateness:</p>
                        <Badge variant="outline" className="mt-1">
                          {response.patient_assessment_findings.appropriateness}
                        </Badge>
                      </div>
                    </div>
                    {response.patient_assessment_findings.patient_summary && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Patient Summary:</p>
                          <div className="bg-gray-50 p-3 rounded-lg space-y-1">
                            <p className="text-sm text-gray-600">
                              <span className="font-medium">Demographics:</span> {response.patient_assessment_findings.patient_summary.demographics}
                            </p>
                            <p className="text-sm text-gray-600">
                              <span className="font-medium">Primary Diagnosis:</span> {response.patient_assessment_findings.patient_summary.primary_diagnosis}
                            </p>
                          </div>
                        </div>
                      </>
                    )}
                    {response.patient_assessment_findings.risk_factors &&
                     response.patient_assessment_findings.risk_factors.length > 0 && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Risk Factors:</p>
                          <ul className="list-disc list-inside space-y-1">
                            {response.patient_assessment_findings.risk_factors.map((factor, i) => (
                              <li key={i} className="text-sm text-gray-600">{factor}</li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </CardContent>
                )}
              </Card>

              <Card>
                <CardHeader className="cursor-pointer" onClick={() => toggleSection('authorization')}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Authorization Findings</CardTitle>
                    {expandedSections.authorization ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </div>
                </CardHeader>
                {expandedSections.authorization && (
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-sm font-medium text-gray-700">Decision:</p>
                      <Badge className={cn("mt-1", getDecisionColor(response.authorization_findings.decision))}>
                        {response.authorization_findings.decision.toUpperCase()}
                      </Badge>
                    </div>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-2">Rationale:</p>
                      <p className="text-sm text-gray-600">{response.authorization_findings.rationale}</p>
                    </div>
                    {response.authorization_findings.authorization_criteria && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Criteria Met:</p>
                          <ul className="list-disc list-inside space-y-1">
                            {response.authorization_findings.authorization_criteria.criteria_met.map((criterion, i) => (
                              <li key={i} className="text-sm text-green-700">{criterion}</li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </CardContent>
                )}
              </Card>

              <Card>
                <CardHeader className="cursor-pointer" onClick={() => toggleSection('recommendations')}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Recommendations</CardTitle>
                    {expandedSections.recommendations ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </div>
                </CardHeader>
                {expandedSections.recommendations && (
                  <CardContent>
                    <ul className="space-y-2">
                      {response.aggregated_recommendations.map((rec, i) => (
                        <li key={i} className="flex gap-2">
                          <CheckCircle className="w-4 h-4 text-blue-900 mt-0.5 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                )}
              </Card>

              <Card>
                <CardHeader className="cursor-pointer" onClick={() => toggleSection('nextSteps')}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Next Steps</CardTitle>
                    {expandedSections.nextSteps ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </div>
                </CardHeader>
                {expandedSections.nextSteps && (
                  <CardContent className="space-y-3">
                    <ul className="space-y-2">
                      {response.next_steps.map((step, i) => (
                        <li key={i} className="flex gap-2">
                          <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-blue-900">{i + 1}</span>
                          </div>
                          <span className="text-sm text-gray-700">{step}</span>
                        </li>
                      ))}
                    </ul>
                    {response.notifications_sent && response.notifications_sent.length > 0 && (
                      <>
                        <Separator />
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-2">Notifications:</p>
                          <ul className="space-y-1">
                            {response.notifications_sent.map((notif, i) => (
                              <li key={i} className="flex gap-2">
                                <Send className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                                <span className="text-sm text-gray-600">{notif}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </CardContent>
                )}
              </Card>

              <div className="flex gap-3 pt-4">
                <Button className="flex-1 bg-blue-900 hover:bg-blue-800">
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Finalize Decision
                </Button>
                <Button variant="outline" className="flex-1">
                  <Send className="w-4 h-4 mr-2" />
                  Send Notification
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// CASE HISTORY SCREEN
// =============================================================================

function CaseHistoryScreen() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterDecision, setFilterDecision] = useState<string>('all')
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  const filteredCases = useMemo(() => {
    return SAMPLE_CASES.filter(caseItem => {
      const matchesSearch = searchTerm === '' ||
        caseItem.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        caseItem.patient_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        caseItem.diagnosis.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesFilter = filterDecision === 'all' || caseItem.decision === filterDecision

      return matchesSearch && matchesFilter
    })
  }, [searchTerm, filterDecision])

  const getDecisionBadge = (decision: string) => {
    if (decision === 'approved') {
      return (
        <Badge className="bg-green-100 text-green-800 border-green-300">
          <CheckCircle className="w-3 h-3 mr-1" />
          Approved
        </Badge>
      )
    }
    if (decision === 'denied') {
      return (
        <Badge className="bg-red-100 text-red-800 border-red-300">
          <XCircle className="w-3 h-3 mr-1" />
          Denied
        </Badge>
      )
    }
    return (
      <Badge className="bg-amber-100 text-amber-800 border-amber-300">
        <Clock className="w-3 h-3 mr-1" />
        Pending
      </Badge>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">Case History</h2>
          <p className="text-gray-500 mt-1">View and search past case decisions</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search by patient name, ID, or diagnosis..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterDecision} onValueChange={setFilterDecision}>
                <SelectTrigger className="w-48">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Decisions</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="denied">Denied</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Decision</TableHead>
                  <TableHead>Reviewer</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCases.length > 0 ? (
                  filteredCases.map((caseItem) => (
                    <>
                      <TableRow
                        key={caseItem.id}
                        className="cursor-pointer hover:bg-gray-50"
                        onClick={() => setExpandedRow(expandedRow === caseItem.id ? null : caseItem.id)}
                      >
                        <TableCell>{new Date(caseItem.date).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-gray-900">{caseItem.patient_name}</p>
                            <p className="text-xs text-gray-500">{caseItem.patient_id}</p>
                          </div>
                        </TableCell>
                        <TableCell>{caseItem.service}</TableCell>
                        <TableCell>{getDecisionBadge(caseItem.decision)}</TableCell>
                        <TableCell className="text-gray-600">{caseItem.reviewer}</TableCell>
                        <TableCell>
                          {expandedRow === caseItem.id ? (
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                          )}
                        </TableCell>
                      </TableRow>
                      {expandedRow === caseItem.id && (
                        <TableRow>
                          <TableCell colSpan={6} className="bg-gray-50">
                            <div className="p-4 space-y-3">
                              <div>
                                <p className="text-sm font-medium text-gray-700 mb-1">Diagnosis:</p>
                                <p className="text-sm text-gray-600">{caseItem.diagnosis}</p>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-700 mb-1">Case Summary:</p>
                                <p className="text-sm text-gray-600">{caseItem.summary}</p>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-700 mb-1">Case ID:</p>
                                <p className="text-sm text-gray-600">{caseItem.id}</p>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                      No cases found matching your filters
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// =============================================================================
// MAIN APP
// =============================================================================

export default function Home() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')

  const handleNewCase = () => {
    setCurrentScreen('case-review')
  }

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <Navigation currentScreen={currentScreen} onNavigate={setCurrentScreen} />

      <div className="flex-1 flex flex-col">
        <header className="bg-white border-b border-gray-200 px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-blue-900">Healthcare Utilization Review</h1>
              <p className="text-sm text-gray-500">AI-Powered Care Management System</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-green-700 border-green-300">
                <Activity className="w-3 h-3 mr-1" />
                System Online
              </Badge>
            </div>
          </div>
        </header>

        {currentScreen === 'dashboard' && <DashboardScreen onNewCase={handleNewCase} />}
        {currentScreen === 'case-review' && <CaseReviewScreen />}
        {currentScreen === 'case-history' && <CaseHistoryScreen />}
      </div>
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import SimpleCopilot from '../components/SimpleCopilot'


export const Route = createFileRoute('/copilot')({
  component: CopilotPage,
})

function CopilotPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <SimpleCopilot />
      </div>
    </div>
  )
}
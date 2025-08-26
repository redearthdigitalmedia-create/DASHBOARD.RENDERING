import logoPath from "@assets/REM Social Profile Image-01_1756234997125.png";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
}

export function AppHeader({ 
  title = "RENDERING STUDIO DASHBOARD", 
  subtitle = "Project Management Portal" 
}: AppHeaderProps) {
  return (
    <div className="flex items-center space-x-3">
      <div className="w-10 h-10 rounded-lg overflow-hidden flex items-center justify-center">
        <img src={logoPath} alt="Red Earth Marketing" className="w-10 h-10 object-cover" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        <p className="text-xs text-gray-500">{subtitle}</p>
      </div>
    </div>
  );
}
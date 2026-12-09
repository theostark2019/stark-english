import './style.css';
import './agro02.css';
import './streaming-theme.css';
import './student-dashboard.css';
import './course-library.css';
import './teacher-dashboard.css';
import './authoring.css';
import './publication.css';
import './beta.css';
import {AppFrame} from '@/components/AppFrame';
export const metadata={title:'Stark Learning',description:'Learn, submit and receive feedback'};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="pt-BR"><body><AppFrame>{children}</AppFrame></body></html>
}

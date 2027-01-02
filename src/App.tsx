import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { AuthGate } from './auth/Gate'
import { Budget } from './trip/Budget'
import { Checklist } from './trip/Checklist'
import { Convoy } from './trip/Convoy'
import { ExpenseForm } from './trip/ExpenseForm'
import { Expenses } from './trip/Expenses'
import { Fund } from './trip/Fund'
import { Itinerary } from './trip/Itinerary'
import { Journal } from './trip/Journal'
import { Members } from './trip/Members'
import { Recap } from './trip/Recap'
import { More } from './trip/More'
import { TripEdit } from './trip/TripEdit'
import { Overview } from './trip/Overview'
import { Settle } from './trip/Settle'
import { TripLayout } from './trip/TripLayout'
import { CreateTrip } from './screens/CreateTrip'
import { Home } from './screens/Home'
import { Join, JoinFromBoard, JoinFromInvite } from './screens/Join'
import { CardEdit } from './screens/PersonCard'
import { Account } from './screens/Account'
import { Tools } from './screens/Tools'
import { ProfileEdit } from './screens/ProfileEdit'
import { RoadBook } from './screens/RoadBook'
import { RoadAlerts } from './screens/RoadAlerts'
import { Nearby } from './screens/Nearby'
import { QuickSplit } from './screens/QuickSplit'
import { Emergency } from './screens/Emergency'
import { Explore, TemplateDetail } from './screens/Explore'
import { Garage } from './screens/Garage'
import { CarBook, ServiceForm } from './screens/CarService'
import { FuelForm } from './screens/FuelLog'
import { IdeaForm, Ideas } from './screens/Ideas'
import { ClubCreate, ClubFind, ClubHome, ClubInfo, ClubJoin, Clubs } from './screens/Clubs'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AuthGate>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tao-chuyen" element={<CreateTrip />} />
          <Route path="/j/:code" element={<Join />} />
          <Route path="/loi-moi/:tripId" element={<JoinFromInvite />} />
          <Route path="/clb/:clubId/chuyen/:tripId" element={<JoinFromBoard />} />
          <Route path="/clb" element={<Clubs />} />
          <Route path="/clb/moi" element={<ClubCreate />} />
          <Route path="/clb/tim" element={<ClubFind />} />
          <Route path="/clb/:clubId" element={<ClubHome />} />
          <Route path="/clb/:clubId/thong-tin" element={<ClubInfo />} />
          <Route path="/c/:code" element={<ClubJoin />} />
          <Route path="/tien-ich" element={<Tools />} />
          <Route path="/muon-di" element={<Ideas />} />
          <Route path="/muon-di/moi" element={<IdeaForm />} />
          <Route path="/muon-di/:id" element={<IdeaForm />} />
          <Route path="/ca-nhan" element={<Account />} />
          <Route path="/ca-nhan/ho-so" element={<ProfileEdit />} />
          <Route path="/ca-nhan/so-cung-duong" element={<RoadBook />} />
          <Route path="/ca-nhan/the" element={<CardEdit />} />
          <Route path="/tai-khoan" element={<Navigate to="/ca-nhan" replace />} />
          <Route path="/canh-bao" element={<RoadAlerts />} />
          <Route path="/quanh-day" element={<Nearby />} />
        <Route path="/chia-nhanh" element={<QuickSplit />} />
        <Route path="/khan-cap" element={<Emergency />} />
          <Route path="/kham-pha" element={<Explore />} />
          <Route path="/kham-pha/:templateId" element={<TemplateDetail />} />
          <Route path="/xe" element={<Garage />} />
          <Route path="/xe/:carId" element={<CarBook />} />
          <Route path="/xe/:carId/moi" element={<ServiceForm />} />
          <Route path="/xe/:carId/sua/:logId" element={<ServiceForm />} />
          <Route path="/xe/:carId/do-xang/moi" element={<FuelForm />} />
          <Route path="/xe/:carId/do-xang/sua/:fuelId" element={<FuelForm />} />
          <Route path="/t/:tripId" element={<TripLayout />}>
            <Route index element={<Overview />} />
            <Route path="lich-trinh" element={<Itinerary />} />
            <Route path="doan-xe" element={<Convoy />} />
            <Route path="nhat-ky" element={<Journal />} />
            <Route path="chi-phi" element={<Expenses />} />
            <Route path="chi-phi/moi" element={<ExpenseForm key="new" />} />
            <Route path="chi-phi/sua/:expenseId" element={<ExpenseForm />} />
            <Route path="tat-toan" element={<Settle />} />
            <Route path="thanh-vien" element={<Members />} />
            <Route path="quy" element={<Fund />} />
            <Route path="ngan-sach" element={<Budget />} />
            <Route path="checklist" element={<Checklist />} />
            <Route path="them" element={<More />} />
            <Route path="thong-tin" element={<TripEdit />} />
            <Route path="tom-tat" element={<Recap />} />
          </Route>
          <Route path="*" element={<Home />} />
        </Routes>
        </AuthGate>
      </BrowserRouter>
    </AuthProvider>
  )
}


export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_usage_logs": {
                  Row: {
                    "completion_tokens": number | null,"created_at": string,"error": string | null,"feature": string,"id": string,"latency_ms": number | null,"model": string,"prompt_tokens": number | null,"provider": string,"status": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "completion_tokens"?: number | null,"created_at"?: string,"error"?: string | null,"feature": string,"id"?: string,"latency_ms"?: number | null,"model": string,"prompt_tokens"?: number | null,"provider": string,"status": string,"user_id"?: string | null
                  }
                  Update: {
                    "completion_tokens"?: number | null,"created_at"?: string,"error"?: string | null,"feature"?: string,"id"?: string,"latency_ms"?: number | null,"model"?: string,"prompt_tokens"?: number | null,"provider"?: string,"status"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_admins_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"application_events": {
                  Row: {
                    "application_id": string,"created_at": string,"from_status": Database["public"]['Enums']["application_status"] | null,"id": string,"to_status": Database["public"]['Enums']["application_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["application_status"] | null,"id"?: string,"to_status": Database["public"]['Enums']["application_status"],"user_id": string
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["application_status"] | null,"id"?: string,"to_status"?: Database["public"]['Enums']["application_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_events_application_id_user_id_fkey"
      columns: ["application_id","user_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "application_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "applied_at": string | null,"board_order": number,"company": string,"cover_letter_id": string | null,"created_at": string,"follow_up_at": string | null,"id": string,"interview_dates": (string)[],"job_id": string | null,"job_url": string | null,"notes": string,"offered_currency": string | null,"offered_salary": number | null,"position": string,"recruiter_email": string | null,"recruiter_name": string | null,"recruiter_phone": string | null,"resume_version_id": string | null,"status": Database["public"]['Enums']["application_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string | null,"board_order"?: number,"company": string,"cover_letter_id"?: string | null,"created_at"?: string,"follow_up_at"?: string | null,"id"?: string,"interview_dates"?: (string)[],"job_id"?: string | null,"job_url"?: string | null,"notes"?: string,"offered_currency"?: string | null,"offered_salary"?: number | null,"position": string,"recruiter_email"?: string | null,"recruiter_name"?: string | null,"recruiter_phone"?: string | null,"resume_version_id"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "applied_at"?: string | null,"board_order"?: number,"company"?: string,"cover_letter_id"?: string | null,"created_at"?: string,"follow_up_at"?: string | null,"id"?: string,"interview_dates"?: (string)[],"job_id"?: string | null,"job_url"?: string | null,"notes"?: string,"offered_currency"?: string | null,"offered_salary"?: number | null,"position"?: string,"recruiter_email"?: string | null,"recruiter_name"?: string | null,"recruiter_phone"?: string | null,"resume_version_id"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_cover_letter_id_user_id_fkey"
      columns: ["cover_letter_id","user_id"]
isOneToOne: false
      referencedRelation: "cover_letters"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "applications_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_resume_version_id_user_id_fkey"
      columns: ["resume_version_id","user_id"]
isOneToOne: false
      referencedRelation: "resume_versions"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "applications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"companies": {
                  Row: {
                    "careers_url": string | null,"created_at": string,"id": string,"logo_url": string | null,"name": string,"slug": string,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "careers_url"?: string | null,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name": string,"slug": string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "careers_url"?: string | null,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name"?: string,"slug"?: string,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"cover_letters": {
                  Row: {
                    "content": string,"created_at": string,"id": string,"job_id": string | null,"kind": Database["public"]['Enums']["cover_letter_kind"],"resume_version_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"id"?: string,"job_id"?: string | null,"kind"?: Database["public"]['Enums']["cover_letter_kind"],"resume_version_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"id"?: string,"job_id"?: string | null,"kind"?: Database["public"]['Enums']["cover_letter_kind"],"resume_version_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cover_letters_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cover_letters_resume_version_id_user_id_fkey"
      columns: ["resume_version_id","user_id"]
isOneToOne: false
      referencedRelation: "resume_versions"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "cover_letters_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education": {
                  Row: {
                    "created_at": string,"degree": string,"field_of_study": string | null,"graduation_year": number | null,"id": string,"institution": string,"position": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"degree": string,"field_of_study"?: string | null,"graduation_year"?: number | null,"id"?: string,"institution": string,"position"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"degree"?: string,"field_of_study"?: string | null,"graduation_year"?: number | null,"id"?: string,"institution"?: string,"position"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ingestion_runs": {
                  Row: {
                    "created_count": number,"error": string | null,"expired_count": number,"fetched_count": number,"finished_at": string | null,"id": string,"rejected_count": number,"source_id": string,"started_at": string,"status": Database["public"]['Enums']["run_status"],"updated_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_count"?: number,"error"?: string | null,"expired_count"?: number,"fetched_count"?: number,"finished_at"?: string | null,"id"?: string,"rejected_count"?: number,"source_id": string,"started_at"?: string,"status"?: Database["public"]['Enums']["run_status"],"updated_count"?: number
                  }
                  Update: {
                    "created_count"?: number,"error"?: string | null,"expired_count"?: number,"fetched_count"?: number,"finished_at"?: string | null,"id"?: string,"rejected_count"?: number,"source_id"?: string,"started_at"?: string,"status"?: Database["public"]['Enums']["run_status"],"updated_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ingestion_runs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "job_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"interview_questions": {
                  Row: {
                    "answered_at": string | null,"created_at": string,"feedback": Json | null,"id": string,"kind": Database["public"]['Enums']["interview_question_kind"],"position": number,"question": string,"score": number | null,"session_id": string,"suggested_answer": string | null,"updated_at": string,"user_answer": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"created_at"?: string,"feedback"?: Json | null,"id"?: string,"kind": Database["public"]['Enums']["interview_question_kind"],"position": number,"question": string,"score"?: number | null,"session_id": string,"suggested_answer"?: string | null,"updated_at"?: string,"user_answer"?: string | null,"user_id": string
                  }
                  Update: {
                    "answered_at"?: string | null,"created_at"?: string,"feedback"?: Json | null,"id"?: string,"kind"?: Database["public"]['Enums']["interview_question_kind"],"position"?: number,"question"?: string,"score"?: number | null,"session_id"?: string,"suggested_answer"?: string | null,"updated_at"?: string,"user_answer"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interview_questions_session_id_user_id_fkey"
      columns: ["session_id","user_id"]
isOneToOne: false
      referencedRelation: "interview_sessions"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "interview_questions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"interview_sessions": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"id": string,"job_id": string | null,"mode": string,"overall_score": number | null,"status": string,"summary": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"id"?: string,"job_id"?: string | null,"mode"?: string,"overall_score"?: number | null,"status"?: string,"summary"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"id"?: string,"job_id"?: string | null,"mode"?: string,"overall_score"?: number | null,"status"?: string,"summary"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interview_sessions_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"job_embeddings": {
                  Row: {
                    "content_hash": string,"created_at": string,"embedding": string,"job_id": string,"model": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_hash": string,"created_at"?: string,"embedding": string,"job_id": string,"model": string,"updated_at"?: string
                  }
                  Update: {
                    "content_hash"?: string,"created_at"?: string,"embedding"?: string,"job_id"?: string,"model"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_embeddings_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"job_matches": {
                  Row: {
                    "created_at": string,"id": string,"input_hash": string,"job_id": string,"match_score": number | null,"matched_skills": (string)[],"method": string,"missing_skills": (string)[],"recommended": boolean,"result": NonNullable<Json>,"resume_version_id": string | null,"score_breakdown": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_hash": string,"job_id": string,"match_score"?: number | null,"matched_skills"?: (string)[],"method": string,"missing_skills"?: (string)[],"recommended"?: boolean,"result"?: NonNullable<Json>,"resume_version_id"?: string | null,"score_breakdown"?: NonNullable<Json>,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_hash"?: string,"job_id"?: string,"match_score"?: number | null,"matched_skills"?: (string)[],"method"?: string,"missing_skills"?: (string)[],"recommended"?: boolean,"result"?: NonNullable<Json>,"resume_version_id"?: string | null,"score_breakdown"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_matches_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_matches_resume_version_id_user_id_fkey"
      columns: ["resume_version_id","user_id"]
isOneToOne: false
      referencedRelation: "resume_versions"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "job_matches_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"job_sources": {
                  Row: {
                    "company_id": string | null,"created_at": string,"enabled": boolean,"id": string,"identifier": string,"kind": Database["public"]['Enums']["job_source_kind"],"last_error": string | null,"last_synced_at": string | null,"name": string,"sync_state": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"identifier": string,"kind": Database["public"]['Enums']["job_source_kind"],"last_error"?: string | null,"last_synced_at"?: string | null,"name": string,"sync_state"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"identifier"?: string,"kind"?: Database["public"]['Enums']["job_source_kind"],"last_error"?: string | null,"last_synced_at"?: string | null,"name"?: string,"sync_state"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_sources_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "application_url": string,"company": string,"company_id": string | null,"company_logo": string | null,"content_hash": string,"country": string | null,"created_at": string,"created_by": string | null,"deadline": string | null,"dedupe_key": string,"description": string,"duplicate_of": string | null,"employment_type": Database["public"]['Enums']["employment_type"] | null,"experience_max_years": number | null,"experience_min_years": number | null,"experience_required": string | null,"external_job_id": string,"first_seen_at": string,"id": string,"last_fetched_at": string,"location": string | null,"posted_at": string | null,"preferred_skills": (string)[],"required_skills": (string)[],"salary_annual_max": number | null,"salary_currency": string | null,"salary_max": number | null,"salary_min": number | null,"salary_period": string | null,"search": unknown,"source_id": string | null,"source_name": Database["public"]['Enums']["job_source_kind"],"status": Database["public"]['Enums']["job_status"],"title": string,"updated_at": string,"work_mode": Database["public"]['Enums']["work_mode"] | null,"match_score": number | null
                  }
                  ComputedFields: "match_score"
                  Insert: {
                    "application_url": string,"company": string,"company_id"?: string | null,"company_logo"?: string | null,"content_hash": string,"country"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"dedupe_key": string,"description"?: string,"duplicate_of"?: string | null,"employment_type"?: Database["public"]['Enums']["employment_type"] | null,"experience_max_years"?: number | null,"experience_min_years"?: number | null,"experience_required"?: string | null,"external_job_id": string,"first_seen_at"?: string,"id"?: string,"last_fetched_at"?: string,"location"?: string | null,"posted_at"?: string | null,"preferred_skills"?: (string)[],"required_skills"?: (string)[],"salary_annual_max"?: never,"salary_currency"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"salary_period"?: string | null,"search"?: never,"source_id"?: string | null,"source_name": Database["public"]['Enums']["job_source_kind"],"status"?: Database["public"]['Enums']["job_status"],"title": string,"updated_at"?: string,"work_mode"?: Database["public"]['Enums']["work_mode"] | null
                  }
                  Update: {
                    "application_url"?: string,"company"?: string,"company_id"?: string | null,"company_logo"?: string | null,"content_hash"?: string,"country"?: string | null,"created_at"?: string,"created_by"?: string | null,"deadline"?: string | null,"dedupe_key"?: string,"description"?: string,"duplicate_of"?: string | null,"employment_type"?: Database["public"]['Enums']["employment_type"] | null,"experience_max_years"?: number | null,"experience_min_years"?: number | null,"experience_required"?: string | null,"external_job_id"?: string,"first_seen_at"?: string,"id"?: string,"last_fetched_at"?: string,"location"?: string | null,"posted_at"?: string | null,"preferred_skills"?: (string)[],"required_skills"?: (string)[],"salary_annual_max"?: never,"salary_currency"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"salary_period"?: string | null,"search"?: never,"source_id"?: string | null,"source_name"?: Database["public"]['Enums']["job_source_kind"],"status"?: Database["public"]['Enums']["job_status"],"title"?: string,"updated_at"?: string,"work_mode"?: Database["public"]['Enums']["work_mode"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_duplicate_of_fkey"
      columns: ["duplicate_of"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "job_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"match_state": {
                  Row: {
                    "created_at": string,"finished_at": string | null,"profile_hash": string | null,"scored_count": number,"started_at": string,"status": string,"unscored_count": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"finished_at"?: string | null,"profile_hash"?: string | null,"scored_count"?: number,"started_at"?: string,"status"?: string,"unscored_count"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"finished_at"?: string | null,"profile_hash"?: string | null,"scored_count"?: number,"started_at"?: string,"status"?: string,"unscored_count"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_state_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "application_id": string | null,"body": string,"created_at": string,"dedupe_key": string,"emailed_at": string | null,"id": string,"job_id": string | null,"kind": Database["public"]['Enums']["notification_kind"],"link": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"body"?: string,"created_at"?: string,"dedupe_key": string,"emailed_at"?: string | null,"id"?: string,"job_id"?: string | null,"kind": Database["public"]['Enums']["notification_kind"],"link"?: string | null,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "application_id"?: string | null,"body"?: string,"created_at"?: string,"dedupe_key"?: string,"emailed_at"?: string | null,"id"?: string,"job_id"?: string | null,"kind"?: Database["public"]['Enums']["notification_kind"],"link"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "contact_email": string,"created_at": string,"full_name": string,"id": string,"job_title": string,"notice_period_days": number | null,"onboarded_at": string | null,"phone": string | null,"updated_at": string,"years_experience": number
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string,"created_at"?: string,"full_name"?: string,"id": string,"job_title"?: string,"notice_period_days"?: number | null,"onboarded_at"?: string | null,"phone"?: string | null,"updated_at"?: string,"years_experience"?: number
                  }
                  Update: {
                    "contact_email"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"job_title"?: string,"notice_period_days"?: number | null,"onboarded_at"?: string | null,"phone"?: string | null,"updated_at"?: string,"years_experience"?: number
                  }
                  Relationships: [
                    
                  ]
                },"resume_embeddings": {
                  Row: {
                    "created_at": string,"embedding": string,"model": string,"resume_version_id": string,"section": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"embedding": string,"model": string,"resume_version_id": string,"section": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"embedding"?: string,"model"?: string,"resume_version_id"?: string,"section"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resume_embeddings_resume_version_id_user_id_fkey"
      columns: ["resume_version_id","user_id"]
isOneToOne: false
      referencedRelation: "resume_versions"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "resume_embeddings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resume_versions": {
                  Row: {
                    "content": NonNullable<Json>,"content_hash": string,"created_at": string,"details": NonNullable<Json>,"id": string,"job_id": string | null,"label": string | null,"project_skills": (string)[],"resume_id": string,"skills": (string)[],"source": string,"source_key": string | null,"tailored": boolean,"template": string,"updated_at": string,"user_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"content_hash": string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"job_id"?: string | null,"label"?: string | null,"project_skills"?: (string)[],"resume_id": string,"skills"?: (string)[],"source"?: string,"source_key"?: string | null,"tailored"?: boolean,"template"?: string,"updated_at"?: string,"user_id": string,"version": number
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"content_hash"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: string,"job_id"?: string | null,"label"?: string | null,"project_skills"?: (string)[],"resume_id"?: string,"skills"?: (string)[],"source"?: string,"source_key"?: string | null,"tailored"?: boolean,"template"?: string,"updated_at"?: string,"user_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "resume_versions_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resume_versions_resume_id_user_id_fkey"
      columns: ["resume_id","user_id"]
isOneToOne: false
      referencedRelation: "resumes"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "resume_versions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resumes": {
                  Row: {
                    "created_at": string,"file_issues": (string)[],"id": string,"is_master": boolean,"mime_type": string | null,"original_filename": string | null,"raw_text": string | null,"storage_path": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_issues"?: (string)[],"id"?: string,"is_master"?: boolean,"mime_type"?: string | null,"original_filename"?: string | null,"raw_text"?: string | null,"storage_path"?: string | null,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"file_issues"?: (string)[],"id"?: string,"is_master"?: boolean,"mime_type"?: string | null,"original_filename"?: string | null,"raw_text"?: string | null,"storage_path"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resumes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_jobs": {
                  Row: {
                    "created_at": string,"job_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"job_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"job_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_jobs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_jobs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"skills": {
                  Row: {
                    "aliases": (string)[],"category": string,"created_at": string,"id": string,"name": string,"normalized_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"category": string,"created_at"?: string,"id"?: string,"name": string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Update: {
                    "aliases"?: (string)[],"category"?: string,"created_at"?: string,"id"?: string,"name"?: string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_company_watchlist": {
                  Row: {
                    "company_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_company_watchlist_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_company_watchlist_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_preferences": {
                  Row: {
                    "alert_threshold": number,"created_at": string,"employment_types": (Database["public"]['Enums']["employment_type"])[],"industries": (string)[],"job_titles": (string)[],"locations": (string)[],"salary_currency": string,"salary_min": number | null,"updated_at": string,"user_id": string,"weight_experience": number,"weight_location": number,"weight_projects": number,"weight_responsibilities": number,"weight_skills": number,"work_modes": (Database["public"]['Enums']["work_mode"])[]
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_threshold"?: number,"created_at"?: string,"employment_types"?: (Database["public"]['Enums']["employment_type"])[],"industries"?: (string)[],"job_titles"?: (string)[],"locations"?: (string)[],"salary_currency"?: string,"salary_min"?: number | null,"updated_at"?: string,"user_id": string,"weight_experience"?: number,"weight_location"?: number,"weight_projects"?: number,"weight_responsibilities"?: number,"weight_skills"?: number,"work_modes"?: (Database["public"]['Enums']["work_mode"])[]
                  }
                  Update: {
                    "alert_threshold"?: number,"created_at"?: string,"employment_types"?: (Database["public"]['Enums']["employment_type"])[],"industries"?: (string)[],"job_titles"?: (string)[],"locations"?: (string)[],"salary_currency"?: string,"salary_min"?: number | null,"updated_at"?: string,"user_id"?: string,"weight_experience"?: number,"weight_location"?: number,"weight_projects"?: number,"weight_responsibilities"?: number,"weight_skills"?: number,"work_modes"?: (Database["public"]['Enums']["work_mode"])[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_skills": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"normalized_name": string | null,"skill_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"normalized_name"?: never,"skill_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"normalized_name"?: never,"skill_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_skills_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_skills_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "job_source_stats": {
                  Row: {
                    "active_jobs": number,"source_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "jobs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "job_sources"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "expire_stale_jobs":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"finish_source_sync":
{ Args: { "p_source_id": string,"p_started_at": string,"p_unchanged": boolean }; Returns: number
                           },
"ingest_jobs":
{ Args: { "p_jobs": Json,"p_source_id": string }; Returns: {
              "created_count": number,"updated_count": number
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"job_similarities":
{ Args: { "p_embedding": string,"p_job_ids": (string)[],"p_model": string }; Returns: {
              "job_id": string,"similarity": number
            }[]
                           },
"jobs_missing_embeddings":
{ Args: { "p_limit": number,"p_model": string }; Returns: {
              "content_hash": string,"description": string,"id": string,"title": string
            }[]
                           },
"log_ai_usage":
{ Args: { "p_completion_tokens": number,"p_error": string,"p_feature": string,"p_latency_ms": number,"p_model": string,"p_prompt_tokens": number,"p_provider": string,"p_status": string }; Returns: undefined
                           },
"match_score":
{ Args: { "job": Omit<Database["public"]['Tables']["jobs"]['Row'], Database["public"]['Tables']["jobs"]['ComputedFields']> }; Returns: number
                           },
"normalize_skill":
{ Args: { "value": string }; Returns: string
                           },
"save_profile":
{ Args: { "payload": Json }; Returns: undefined
                           },
"save_resume_version":
{ Args: { "payload": Json }; Returns: string
                           }
          }
          Enums: {
            "application_status": "interested"|"saved"|"resume_prepared"|"applied"|"assessment"|"interview_scheduled"|"interview_completed"|"offer_received"|"rejected"|"withdrawn","cover_letter_kind": "cover_letter"|"short_message"|"recruiter_outreach"|"linkedin_connection","employment_type": "full_time"|"part_time"|"contract"|"internship"|"temporary","interview_question_kind": "technical"|"hr"|"behavioral"|"project"|"skill_gap"|"role_specific","job_source_kind": "greenhouse"|"lever"|"ashby"|"manual"|"feed"|"linkedin"|"indeed","job_status": "active"|"possibly_closed"|"expired","notification_kind": "new_match"|"high_match"|"watched_company"|"follow_up"|"interview"|"job_closing"|"system","run_status": "running"|"succeeded"|"partial"|"failed","work_mode": "remote"|"hybrid"|"onsite"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "application_status": ["interested", "saved", "resume_prepared", "applied", "assessment", "interview_scheduled", "interview_completed", "offer_received", "rejected", "withdrawn"],"cover_letter_kind": ["cover_letter", "short_message", "recruiter_outreach", "linkedin_connection"],"employment_type": ["full_time", "part_time", "contract", "internship", "temporary"],"interview_question_kind": ["technical", "hr", "behavioral", "project", "skill_gap", "role_specific"],"job_source_kind": ["greenhouse", "lever", "ashby", "manual", "feed", "linkedin", "indeed"],"job_status": ["active", "possibly_closed", "expired"],"notification_kind": ["new_match", "high_match", "watched_company", "follow_up", "interview", "job_closing", "system"],"run_status": ["running", "succeeded", "partial", "failed"],"work_mode": ["remote", "hybrid", "onsite"]
          }
        }
} as const

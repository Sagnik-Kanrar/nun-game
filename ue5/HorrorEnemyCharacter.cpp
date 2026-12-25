#include "HorrorEnemyCharacter.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Components/CapsuleComponent.h"

void UHorrorEnemyAnimInstance::NativeUpdateAnimation(float DeltaSeconds)
{
    Super::NativeUpdateAnimation(DeltaSeconds);

    APawn* OwnerPawn = TryGetPawnOwner();
    if (!OwnerPawn) return;

    GroundSpeed = OwnerPawn->GetVelocity().Size2D();

    if (const AHorrorEnemyCharacter* Enemy = Cast<AHorrorEnemyCharacter>(OwnerPawn))
    {
        AIState = Enemy->CurrentState;
        HeadLookTarget = Enemy->GetHeadLookTarget();

        const float TargetAlpha = (AIState == EHorrorAIState::Chase || AIState == EHorrorAIState::Investigate) ? 1.0f : 0.0f;
        HeadLookAlpha = FMath::FInterpTo(HeadLookAlpha, TargetAlpha, DeltaSeconds, 6.0f);

        const float TargetJaw = (AIState == EHorrorAIState::Chase || AIState == EHorrorAIState::Jumpscare) ? 0.65f : 0.0f;
        JawOpenAlpha = FMath::FInterpTo(JawOpenAlpha, TargetJaw, DeltaSeconds, 8.0f);
    }

    // Randomized natural blinking (2.5s - 6.0s)
    BlinkCooldown -= DeltaSeconds;
    if (BlinkCooldown <= 0.0f)
    {
        BlinkCooldown = FMath::FRandRange(2.5f, 6.0f);
    }
    const float DesiredBlink = (BlinkCooldown < 0.14f && AIState != EHorrorAIState::Chase) ? 1.0f : 0.0f;
    BlinkAlpha = FMath::FInterpTo(BlinkAlpha, DesiredBlink, DeltaSeconds, 24.0f);
}

AHorrorEnemyCharacter::AHorrorEnemyCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    GetCapsuleComponent()->InitCapsuleSize(34.0f, 92.0f);
    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 360.0f, 0.0f);
    GetCharacterMovement()->MaxWalkSpeed = PatrolSpeed;
}

void AHorrorEnemyCharacter::BeginPlay()
{
    Super::BeginPlay();
    GetCharacterMovement()->MaxWalkSpeed = PatrolSpeed;
}

void AHorrorEnemyCharacter::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);

    if (CurrentState == EHorrorAIState::Investigate || CurrentState == EHorrorAIState::Search)
    {
        StateTimer -= DeltaTime;
        if (StateTimer <= 0.0f)
        {
            CurrentState = EHorrorAIState::Patrol;
            GetCharacterMovement()->MaxWalkSpeed = PatrolSpeed;
        }
    }
}

void AHorrorEnemyCharacter::ReportNoiseEvent(FVector NoiseLocation, float Loudness)
{
    if (CurrentState == EHorrorAIState::Chase || CurrentState == EHorrorAIState::Jumpscare) return;

    const float Dist = FVector::Dist(GetActorLocation(), NoiseLocation);
    if (Dist <= Loudness * 1200.0f)
    {
        CurrentState = EHorrorAIState::Investigate;
        LastKnownPlayerLocation = NoiseLocation;
        StateTimer = 5.5f;
        GetCharacterMovement()->MaxWalkSpeed = InvestigateSpeed;
    }
}

void AHorrorEnemyCharacter::TriggerJumpscare(AActor* PlayerActor)
{
    if (CurrentState == EHorrorAIState::Jumpscare) return;
    CurrentState = EHorrorAIState::Jumpscare;
    GetCharacterMovement()->StopMovementImmediately();

    if (JumpscareSound)
    {
        UGameplayStatics::PlaySoundAtLocation(this, JumpscareSound, GetActorLocation());
    }
    if (JumpscareMontage)
    {
        PlayAnimMontage(JumpscareMontage);
    }
    if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
    {
        if (PlayerActor)
        {
            PC->SetViewTargetWithBlend(this, 0.15f);
        }
    }
}
